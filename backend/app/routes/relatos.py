from fastapi import APIRouter, Depends, status
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.conexao import obter_sessao
from app.models.relato_problema import RelatoProblema
from app.models.sessao import Sessao
from app.routes.dependencias import (
    obter_sessao_autenticada,
    obter_sessao_gestor,
    validar_origem_requisicao,
)

router = APIRouter(prefix="/api/relatos", tags=["Relatos de problemas"])


@router.get("")
def listar_relatos(
    _gestor: Sessao = Depends(obter_sessao_gestor),
    banco: Session = Depends(obter_sessao),
):
    relatos = banco.scalars(
        select(RelatoProblema).order_by(RelatoProblema.data_relato.desc())
    ).all()
    return [
        {
            "id": str(relato.id),
            "usuario_id": str(relato.usuario_id),
            "categoria": relato.categoria,
            "pagina": relato.pagina,
            "descricao": relato.descricao,
            "data_relato": relato.data_relato,
        }
        for relato in relatos
    ]


class RelatoRequest(BaseModel):
    categoria: str = Field(min_length=1, max_length=40)
    pagina: str = Field(min_length=1, max_length=160)
    descricao: str = Field(min_length=10, max_length=5000)

    @field_validator("categoria", "pagina", "descricao")
    @classmethod
    def texto_nao_vazio(cls, valor: str) -> str:
        valor = valor.strip()
        if not valor:
            raise ValueError("Este campo não pode ficar vazio.")
        return valor


@router.post("", status_code=status.HTTP_201_CREATED)
def criar_relato(
    dados: RelatoRequest,
    sessao: Sessao = Depends(obter_sessao_autenticada),
    _origem: None = Depends(validar_origem_requisicao),
    banco: Session = Depends(obter_sessao),
):
    relato = RelatoProblema(usuario_id=sessao.usuario_id, **dados.model_dump())
    banco.add(relato)
    banco.commit()
    banco.refresh(relato)
    return {"id": str(relato.id), "data_relato": relato.data_relato, "mensagem": "Relato enviado."}
