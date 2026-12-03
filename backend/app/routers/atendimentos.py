from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import get_db
from app import models
from app.schemas.atendimento import AtendimentoCreate, AtendimentoOut, ConsultaNaFila, FilaAtendimento
from app.schemas.consulta import ConsultaOut
from app.seguranca import usuario_atual

router = APIRouter(prefix="/atendimentos", tags=["Atendimentos"])

# Consultas que ainda podem receber atendimento
STATUS_EM_ABERTO = ("aguardando", "confirmada", "em_atendimento")


def veterinario_do_usuario(db: Session, usuario: models.Usuario) -> models.Veterinario | None:
    """O usuário de perfil veterinário é ligado ao cadastro de veterinário
    pelo e-mail (o mesmo vínculo que o REQ 06 usa ao excluir o veterinário)."""
    return (
        db.query(models.Veterinario)
        .filter(func.lower(models.Veterinario.email) == usuario.email.strip().lower())
        .first()
    )


def _na_fila(c: models.Consulta) -> ConsultaNaFila:
    return ConsultaNaFila(
        **ConsultaOut.model_validate(c).model_dump(),
        veterinario_nome=c.veterinario.nome if c.veterinario else None,
        animal_especie=c.animal.especie if c.animal else None,
        animal_raca=c.animal.raca if c.animal else None,
    )


@router.get("/fila", response_model=FilaAtendimento)
def fila_de_atendimento(
    todos: bool = Query(False, description="Veterinário: incluir as consultas dos colegas"),
    usuario: models.Usuario = Depends(usuario_atual),
    db: Session = Depends(get_db),
):
    """Consultas em aberto. O veterinário vê as próprias e, com todos=true,
    também as dos colegas (só para consulta: o registro continua restrito
    às dele). Administrador e recepcionista veem sempre as de todos."""
    q = db.query(models.Consulta).filter(models.Consulta.status.in_(STATUS_EM_ABERTO))
    vet = veterinario_do_usuario(db, usuario) if usuario.perfil == "veterinario" else None
    somente_proprias = usuario.perfil == "veterinario" and not todos

    if somente_proprias:
        if vet is None:
            return FilaAtendimento(veterinario=None, somente_proprias=True, consultas=[])
        q = q.filter(models.Consulta.veterinario_id == vet.id)

    consultas = q.order_by(models.Consulta.data, models.Consulta.hora_inicio).all()
    return FilaAtendimento(
        veterinario=vet, somente_proprias=somente_proprias, consultas=[_na_fila(c) for c in consultas]
    )


@router.post("/", response_model=AtendimentoOut, status_code=status.HTTP_201_CREATED)
def registrar_atendimento(
    dados: AtendimentoCreate,
    usuario: models.Usuario = Depends(usuario_atual),
    db: Session = Depends(get_db),
):
    consulta = db.get(models.Consulta, dados.consulta_id)
    if not consulta:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Consulta não encontrada")

    # Só o veterinário responsável pela consulta registra o atendimento
    if usuario.perfil == "veterinario":
        vet = veterinario_do_usuario(db, usuario)
        if vet is None or consulta.veterinario_id != vet.id:
            raise HTTPException(
                status.HTTP_403_FORBIDDEN, "Esta consulta está agendada para outro veterinário"
            )

    ja_existe = db.query(models.Atendimento).filter_by(consulta_id=dados.consulta_id).first()
    if ja_existe:
        if consulta.status != "concluida":
            consulta.status = "concluida"
            db.commit()
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Esta consulta já tem atendimento registrado")

    if consulta.status == "cancelada":
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Esta consulta foi cancelada")
    if consulta.data > date.today():
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "O atendimento só pode ser registrado a partir do dia da consulta"
        )

    atendimento = models.Atendimento(**dados.model_dump())
    consulta.status = "concluida"
    db.add(atendimento)
    db.commit()
    db.refresh(atendimento)
    return atendimento
