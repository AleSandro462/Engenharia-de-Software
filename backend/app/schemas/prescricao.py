from datetime import datetime
from typing import Optional
from pydantic import BaseModel, field_validator

class PrescricaoCreate(BaseModel):
    atendimento_id: int
    medicamento: str
    dosagem: str
    posologia: str
    duracao: Optional[str] = None
    observacoes: Optional[str] = None

    @field_validator("medicamento", "dosagem", "posologia")
    @classmethod
    def nao_vazio(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Campo obrigatório não pode ficar em branco.")
        return v

class PrescricaoOut(BaseModel):
    id: int
    atendimento_id: int
    medicamento: str
    dosagem: str
    posologia: str
    duracao: Optional[str] = None
    observacoes: Optional[str] = None
    emitida_em: datetime
    animal_nome: str
    tutor_nome: str
    veterinario_nome: str
    veterinario_crmv: str
    diagnostico: str

    class Config:
        from_attributes = True