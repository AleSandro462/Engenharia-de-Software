from datetime import date, datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, field_validator, model_validator


class VacinaCreate(BaseModel):
    animal_id: int
    tipo: str
    data_aplicacao: date
    data_proxima_dose: Optional[date] = None
    observacoes: Optional[str] = None

    @field_validator("tipo")
    @classmethod
    def tipo_nao_vazio(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Informe o tipo da vacina.")
        return v

    @model_validator(mode="after")
    def validar_datas(self):
        if self.data_aplicacao > date.today():
            raise ValueError("A data de aplicação não pode ser futura.")
        if self.data_proxima_dose and self.data_proxima_dose <= self.data_aplicacao:
            raise ValueError("A próxima dose deve ser depois da data de aplicação.")
        return self


class VacinaOut(BaseModel):
    id: int
    animal_id: int
    tipo: str
    data_aplicacao: date
    data_proxima_dose: Optional[date] = None
    observacoes: Optional[str] = None
    registrada_em: datetime
    animal_nome: str
    animal_especie: str
    tutor_nome: str

    model_config = ConfigDict(from_attributes=True)
