import logging

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.conexao import obter_sessao
from app.models.registro_consulta import RegistroConsulta
from app.models.sessao import Sessao
from app.routes.dependencias import obter_sessao_autenticada, validar_origem_requisicao
from app.schemas.explicacao import (
    ConsultaGeoespacial,
    ExplicacaoRequest,
    ExplicacaoResponse,
    GerarExplicacaoRegistroRequest,
)
from app.services.ia.principal import gerar_explicacao


logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/explicacao", tags=["Inteligência Artificial"])


@router.post("", response_model=ExplicacaoResponse)
def solicitar_explicacao(
    dados: GerarExplicacaoRegistroRequest,
    sessao: Sessao = Depends(obter_sessao_autenticada),
    _origem: None = Depends(validar_origem_requisicao),
    banco: Session = Depends(obter_sessao),
) -> ExplicacaoResponse:
    registro = banco.scalar(
        select(RegistroConsulta)
        .where(
            RegistroConsulta.id == dados.registro_id,
            RegistroConsulta.usuario_id == sessao.usuario_id,
        )
        .with_for_update()
    )
    if registro is None:
        raise HTTPException(status_code=404, detail="Registro não encontrado.")

    if registro.explicacao_ia:
        return ExplicacaoResponse.model_validate(registro.explicacao_ia)

    valores_geograficos = (
        registro.altitude_m,
        registro.declividade_percentual,
        registro.tipo_solo,
        registro.aptidao_agricola,
    )
    if not any(valor is not None and (not isinstance(valor, str) or valor.strip()) for valor in valores_geograficos):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Não há dados geográficos disponíveis para gerar a interpretação.",
        )

    consulta = ConsultaGeoespacial(
        latitude=float(registro.latitude),
        longitude=float(registro.longitude),
        altitude_m=float(registro.altitude_m) if registro.altitude_m is not None else None,
        declividade_percentual=(
            float(registro.declividade_percentual)
            if registro.declividade_percentual is not None
            else None
        ),
        tipo_solo=registro.tipo_solo,
        aptidao_agricola=registro.aptidao_agricola,
        status_consulta=registro.status_consulta,
        dados_ausentes=registro.dados_ausentes,
        falhas_fontes=registro.falhas_fontes,
        dados_desatualizados=registro.dados_desatualizados,
    )
    try:
        resposta = gerar_explicacao(ExplicacaoRequest(consulta=consulta))
        registro.explicacao_ia = resposta.model_dump(mode="json")
        banco.commit()
        return resposta
    except (RuntimeError, ValueError) as erro:
        banco.rollback()
        logger.warning("Falha na geração de explicação: %s", erro)
        raise HTTPException(status_code=503, detail=str(erro)) from erro
    except Exception as erro:
        banco.rollback()
        logger.exception("Erro inesperado ao gerar explicação")
        raise HTTPException(
            status_code=500,
            detail="Erro interno ao gerar a explicação.",
        ) from erro
