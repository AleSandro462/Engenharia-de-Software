from datetime import datetime
from pydantic import BaseModel, ConfigDict

from app.schemas.consulta import ConsultaOut


class AtendimentoCreate(BaseModel):
    consulta_id: int
    diagnostico: str
    observacoes: str | None = None
    procedimentos: str | None = None


class AtendimentoOut(AtendimentoCreate):
    id: int
    registrado_em: datetime
    model_config = ConfigDict(from_attributes=True)


class ConsultaNaFila(ConsultaOut):
    """Consulta em aberto, com os dados que a tela de atendimentos mostra."""
    veterinario_nome: str | None = None
    animal_especie: str | None = None
    animal_raca: str | None = None


class VeterinarioDaFila(BaseModel):
    id: int
    nome: str
    especialidade: str | None = None
    model_config = ConfigDict(from_attributes=True)


class FilaAtendimento(BaseModel):
    """Fila do usuário logado. Para o veterinário, só as consultas dele;
    `veterinario` fica nulo quando o usuário veterinário não tem cadastro
    de veterinário com o mesmo e-mail (ou quando o perfil é outro)."""
    veterinario: VeterinarioDaFila | None = None
    somente_proprias: bool
    consultas: list[ConsultaNaFila]
