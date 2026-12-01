from datetime import date, datetime
from typing import Optional
from pydantic import BaseModel, field_validator


class AlternarAvisadoPayload(BaseModel):
    avisado: bool


class VacinacaoLembreteCreate(BaseModel):
    animal_id: int
    vacina: str
    data_prevista: date
    observacoes: Optional[str] = None

    @field_validator("vacina")
    @classmethod
    def validar_vacina(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Informe o nome da vacina.")
        return v


class NotificacaoOut(BaseModel):
    id: int
    tipo: str
    titulo: str
    mensagem: str
    canal: str
    status: str
    data_prevista: date
    consulta_id: Optional[int] = None
    animal_id: int
    tutor_id: int
    criada_em: datetime
    enviada_em: Optional[datetime] = None
    animal_nome: str
    tutor_nome: str
    tutor_telefone: str
    tutor_email: Optional[str] = None

    class Config:
        from_attributes = True


class ConsultaAgendadaPendenteOut(BaseModel):
    consulta_id: int
    data: date
    hora_inicio: str
    tipo: str
    animal_id: int
    animal_nome: str
    tutor_id: int
    tutor_nome: str
    tutor_telefone: str
    tutor_email: Optional[str] = None
    veterinario_nome: str
    mensagem_whatsapp: str
    ja_notificada: bool
    ultima_notificacao_em: Optional[datetime] = None


class AnimalOpcaoOut(BaseModel):
    id: int
    nome: str
    especie: str
    tutor_nome: str
    tutor_telefone: str


class PainelNotificacoesOut(BaseModel):
    total_pendentes: int
    consultas_agendadas: list[ConsultaAgendadaPendenteOut]
    vacinacoes: list[NotificacaoOut]