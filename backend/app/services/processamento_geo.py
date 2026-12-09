
import logging
from functools import lru_cache
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd
import rasterio

from shapely.geometry import Point
from rasterio.warp import transform

from app.config.settings import (
    ALTITUDE_PATH,
    DECLIVIDADE_PATH,
    SOLOS_PATH,
    APTIDAO_PATH
)


# ==========================================
# CONFIGURACOES DO PROCESSAMENTO GEOESPACIAL
# ==========================================

CAMPO_SOLO = "legenda"
CAMPO_APTIDAO = "Simb_Apt"
logger = logging.getLogger(__name__)
_CAMPOS_GEOGRAFICOS = (
    "altitude_m",
    "declividade_percentual",
    "tipo_solo",
    "aptidao_agricola",
)


@lru_cache(maxsize=1)
def _limites_area_monitorada():
    """Calcula o envelope comum das camadas raster e de aptidão em WGS84."""
    proj_data = Path(rasterio.__file__).resolve().parent / "proj_data"
    limites = []
    try:
        for caminho in (ALTITUDE_PATH, DECLIVIDADE_PATH):
            with rasterio.Env(PROJ_LIB=str(proj_data)):
                with rasterio.open(caminho) as fonte:
                    if fonte.crs is None:
                        return None
                    if fonte.crs.is_geographic:
                        bounds = fonte.bounds
                    else:
                        from rasterio.warp import transform_bounds

                        bounds = transform_bounds(
                            fonte.crs,
                            "EPSG:4326",
                            *fonte.bounds,
                            densify_pts=21,
                        )
                    limites.append(tuple(float(valor) for valor in bounds))

        if aptidao_gdf is not None and not aptidao_gdf.empty:
            aptidao_area = aptidao_gdf
            if aptidao_area.crs is not None and not aptidao_area.crs.is_geographic:
                aptidao_area = aptidao_area.to_crs("EPSG:4326")
            limites.append(tuple(float(valor) for valor in aptidao_area.total_bounds))
    except Exception as erro:
        logger.warning(
            "Não foi possível determinar a cobertura geográfica (%s).",
            type(erro).__name__,
        )
        return None

    if not limites:
        return None
    envelope = (
        max(item[0] for item in limites),
        max(item[1] for item in limites),
        min(item[2] for item in limites),
        min(item[3] for item in limites),
    )
    return envelope if envelope[0] <= envelope[2] and envelope[1] <= envelope[3] else None


def _esta_fora_area_monitorada(latitude, longitude):
    limites = _limites_area_monitorada()
    if limites is None:
        # Sem limites confiáveis, não classifique falta de dados como ponto externo.
        return False
    xmin, ymin, xmax, ymax = limites
    return not (xmin <= longitude <= xmax and ymin <= latitude <= ymax)


# ==========================================
# CARREGAMENTO DOS DADOS VETORIAIS
# ==========================================

# Os arquivos GeoPackage sao carregados uma vez
# para evitar releitura em cada consulta.

def _carregar_gpkg(caminho, rotulo):
    try:
        return gpd.read_file(caminho)
    except Exception:
        logger.exception("Não foi possível carregar a fonte geográfica %s.", rotulo)
        return None


tipo_solo_gdf = _carregar_gpkg(SOLOS_PATH, "tipo_solo")
aptidao_gdf = _carregar_gpkg(APTIDAO_PATH, "aptidao_agricola")


# ==========================================
# CONSULTA EM ARQUIVOS RASTER
# ==========================================

def consultar_raster(caminho, latitude, longitude):
    # O ambiente Windows pode definir PROJ_LIB para a instalação do PostGIS,
    # cuja base pode ser incompatível com o GDAL empacotado pelo Rasterio.
    proj_data = Path(rasterio.__file__).resolve().parent / "proj_data"
    with rasterio.Env(PROJ_LIB=str(proj_data)):
        with rasterio.open(caminho) as src:
            if src.crs is None:
                raise ValueError(
                    "O raster nao possui sistema de referencia definido."
                )

            x, y = transform(
                "EPSG:4326",
                src.crs,
                [longitude],
                [latitude]
            )

            valores = next(
                src.sample([(x[0], y[0])], masked=True)
            )

            valor = valores[0]

            if np.ma.is_masked(valor) or pd.isna(valor):
                return None

            return float(valor)


# ==========================================
# CONSULTA EM ARQUIVOS GEOPACKAGE
# ==========================================

def consultar_gpkg(gdf, latitude, longitude, campo):

    if gdf is None:
        raise RuntimeError("A camada geográfica não foi carregada.")

    if gdf.crs is None:
        raise ValueError(
            "O GeoPackage nao possui CRS definido."
        )

    if campo not in gdf.columns:
        raise ValueError(
            f"Campo '{campo}' nao encontrado. "
            f"Colunas disponiveis: {gdf.columns.tolist()}"
        )

    ponto = gpd.GeoSeries(
        [Point(longitude, latitude)],
        crs="EPSG:4326"
    ).to_crs(gdf.crs).iloc[0]

    selecionados = gdf.loc[
        gdf.geometry.notna()
        & gdf.geometry.intersects(ponto)
    ]

    if selecionados.empty:
        return None

    valor = selecionados.iloc[0][campo]

    if pd.isna(valor):
        return None

    texto = str(valor).strip()
    return texto or None


# ==========================================
# PROCESSAMENTO DE UMA CONSULTA GEOGRAFICA
# ==========================================

def consultar_coordenada(latitude, longitude):

    # Validacao das coordenadas
    if not -90 <= latitude <= 90:
        raise ValueError("Latitude deve estar entre -90 e 90.")

    if not -180 <= longitude <= 180:
        raise ValueError("Longitude deve estar entre -180 e 180.")

    if _esta_fora_area_monitorada(latitude, longitude):
        return {
            "latitude": latitude,
            "longitude": longitude,
            **{campo: None for campo in _CAMPOS_GEOGRAFICOS},
            "status_consulta": "SEM_RESULTADOS",
            "dados_ausentes": list(_CAMPOS_GEOGRAFICOS),
            "falhas_fontes": [],
            "fora_area_monitorada": True,
        }

    fontes = {
        "altitude_m": lambda: consultar_raster(ALTITUDE_PATH, latitude, longitude),
        "declividade_percentual": lambda: consultar_raster(DECLIVIDADE_PATH, latitude, longitude),
        "tipo_solo": lambda: consultar_gpkg(tipo_solo_gdf, latitude, longitude, CAMPO_SOLO),
        "aptidao_agricola": lambda: consultar_gpkg(aptidao_gdf, latitude, longitude, CAMPO_APTIDAO),
    }
    resultado = {"latitude": latitude, "longitude": longitude}
    falhas = []
    for campo, consultar in fontes.items():
        try:
            resultado[campo] = consultar()
        except Exception as erro:
            logger.warning(
                "Falha na consulta da fonte geográfica %s (%s).",
                campo,
                type(erro).__name__,
            )
            resultado[campo] = None
            falhas.append(campo)

    ausentes = [campo for campo in fontes if resultado[campo] is None]
    disponiveis = len(fontes) - len(ausentes)
    estado = "COMPLETA" if not ausentes else "PARCIAL" if disponiveis else "SEM_RESULTADOS"
    resultado.update({
        "status_consulta": estado,
        "dados_ausentes": ausentes,
        "falhas_fontes": falhas,
        "fora_area_monitorada": False,
    })
    return resultado
