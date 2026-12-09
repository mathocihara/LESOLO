import unittest

from app.schemas.explicacao import ExplicacaoResponse
from app.services.ia.principal import _reconciliar_resposta


class TesteReconciliacaoIA(unittest.TestCase):
    def test_usa_referencia_recuperada_quando_modelo_omite_citacao(self) -> None:
        referencia = {
            "titulo": "Registro de solo 12",
            "origem": "Catálogo técnico local.",
            "trecho_utilizado": "Correspondência de solo\nTipo: Latossolo",
        }
        resposta = ExplicacaoResponse(
            status="parcial",
            explicacao={
                "dados_recebidos": "Tipo de solo Latossolo.",
                "interpretacao_aptidao": "A classificação de aptidão está ausente.",
                "relacao_variaveis_geoespaciais": "Dados complementares.",
                "implicacoes_praticas": "Não é possível indicar uso.",
                "limitacoes": "Dados disponíveis limitados.",
            },
            referencias=[],
            avisos=[],
        )

        reconciliada = _reconciliar_resposta(
            resposta,
            [referencia],
            [],
            {
                "aptidao_agricola": None,
                "tipo_solo": "Latossolo",
                "altitude_m": 812.0,
                "declividade_percentual": 7.0,
            },
            None,
        )

        self.assertEqual([item.model_dump() for item in reconciliada.referencias], [referencia])
        self.assertEqual(reconciliada.status, "parcial")


if __name__ == "__main__":
    unittest.main()
