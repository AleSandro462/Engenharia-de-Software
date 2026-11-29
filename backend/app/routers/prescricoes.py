from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app import models
from app.schemas.prescricao import PrescricaoCreate, PrescricaoOut

router = APIRouter(prefix="/prescricoes", tags=["Prescrições"])


@router.post("/", response_model=PrescricaoOut, status_code=status.HTTP_201_CREATED)
def emitir_prescricao(dados: PrescricaoCreate, db: Session = Depends(get_db)):
    atendimento = db.get(models.Atendimento, dados.atendimento_id)
    if not atendimento:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Atendimento não encontrado")

    prescricao = models.Prescricao(**dados.model_dump())
    db.add(prescricao)
    db.commit()
    db.refresh(prescricao)
    return prescricao

@router.get("/", response_model=list[PrescricaoOut])
def listar_prescricoes(
    atendimento_id: int | None = None,
    animal_id: int | None = None,
    db: Session = Depends(get_db),
):
    q = db.query(models.Prescricao)
    if atendimento_id:
        q = q.filter(models.Prescricao.atendimento_id == atendimento_id)
    if animal_id:
        q = (
            q.join(models.Atendimento)
            .join(models.Consulta)
            .filter(models.Consulta.animal_id == animal_id)
        )
    return q.order_by(models.Prescricao.emitida_em.desc()).all()

@router.get("/{prescricao_id}", response_model=PrescricaoOut)
def obter_prescricao(prescricao_id: int, db: Session = Depends(get_db)):
    prescricao = db.get(models.Prescricao, prescricao_id)
    if not prescricao:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Prescrição não encontrada")
    return prescricao

@router.delete("/{prescricao_id}")
def excluir_prescricao(prescricao_id: int, db: Session = Depends(get_db)):
    prescricao = db.get(models.Prescricao, prescricao_id)
    if not prescricao:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Prescrição não encontrada")
    db.delete(prescricao)
    db.commit()
    return {"mensagem": "Prescrição removida."}