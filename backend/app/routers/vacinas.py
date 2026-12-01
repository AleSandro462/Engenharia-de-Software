from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app import models
from app.schemas.vacina import VacinaCreate, VacinaOut

router = APIRouter(prefix="/vacinas", tags=["Vacinação"])


@router.post("/", response_model=VacinaOut, status_code=status.HTTP_201_CREATED)
def registrar_vacina(dados: VacinaCreate, db: Session = Depends(get_db)):
    if not db.get(models.Animal, dados.animal_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Animal não encontrado")

    vacina = models.Vacina(**dados.model_dump())
    db.add(vacina)
    db.commit()
    db.refresh(vacina)
    return vacina


@router.get("/", response_model=list[VacinaOut])
def listar_vacinas(
    animal_id: int | None = None,
    proximas_dias: int | None = None,
    db: Session = Depends(get_db),
):
    """Lista as vacinas. Com `proximas_dias`, devolve só as doses previstas
    até hoje + N dias (inclui as atrasadas), úteis para o REQ 16."""
    q = db.query(models.Vacina)
    if animal_id:
        q = q.filter(models.Vacina.animal_id == animal_id)
    if proximas_dias is not None:
        limite = date.today() + timedelta(days=proximas_dias)
        q = q.filter(
            models.Vacina.data_proxima_dose.isnot(None),
            models.Vacina.data_proxima_dose <= limite,
        )
    return q.order_by(models.Vacina.data_aplicacao.desc(), models.Vacina.id.desc()).all()


@router.get("/{vacina_id}", response_model=VacinaOut)
def obter_vacina(vacina_id: int, db: Session = Depends(get_db)):
    vacina = db.get(models.Vacina, vacina_id)
    if not vacina:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Vacina não encontrada")
    return vacina


@router.delete("/{vacina_id}")
def excluir_vacina(vacina_id: int, db: Session = Depends(get_db)):
    vacina = db.get(models.Vacina, vacina_id)
    if not vacina:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Vacina não encontrada")
    db.delete(vacina)
    db.commit()
    return {"mensagem": "Registro de vacina removido."}
