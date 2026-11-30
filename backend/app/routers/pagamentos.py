from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app import models
from app.schemas.pagamento import PagamentoCreate, PagamentoOut

router = APIRouter(prefix="/pagamentos", tags=["Pagamentos"])


@router.post("/", response_model=PagamentoOut, status_code=status.HTTP_201_CREATED)
def registrar_pagamento(dados: PagamentoCreate, db: Session = Depends(get_db)):
    consulta = db.get(models.Consulta, dados.consulta_id)
    if not consulta:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Consulta não encontrada.")

    if consulta.status == "cancelada":
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "Não é possível registrar pagamento para uma consulta cancelada.",
        )

    ja_existe = db.query(models.Pagamento).filter_by(consulta_id=dados.consulta_id).first()
    if ja_existe:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "Esta consulta já possui pagamento registrado.",
        )

    pagamento = models.Pagamento(**dados.model_dump())
    db.add(pagamento)
    db.commit()
    db.refresh(pagamento)
    return pagamento


@router.get("/", response_model=list[PagamentoOut])
def listar_pagamentos(
    status_pagamento: str | None = None,
    forma_pagamento: str | None = None,
    db: Session = Depends(get_db),
):
    q = db.query(models.Pagamento)
    if status_pagamento:
        q = q.filter(models.Pagamento.status == status_pagamento.lower())
    if forma_pagamento:
        q = q.filter(models.Pagamento.forma_pagamento == forma_pagamento)
    return q.order_by(models.Pagamento.registrado_em.desc()).all()


@router.patch("/{pagamento_id}/quitar", response_model=PagamentoOut)
def quitar_pagamento(pagamento_id: int, db: Session = Depends(get_db)):
    pagamento = db.get(models.Pagamento, pagamento_id)
    if not pagamento:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Pagamento não encontrado.")
    if pagamento.status == "pago":
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Este pagamento já está quitado.")

    pagamento.status = "pago"
    pagamento.registrado_em = datetime.now()
    db.commit()
    db.refresh(pagamento)
    return pagamento


@router.delete("/{pagamento_id}")
def remover_pagamento(pagamento_id: int, db: Session = Depends(get_db)):
    pagamento = db.get(models.Pagamento, pagamento_id)
    if not pagamento:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Pagamento não encontrado.")
    db.delete(pagamento)
    db.commit()
    return {"mensagem": "Registro de pagamento removido."}