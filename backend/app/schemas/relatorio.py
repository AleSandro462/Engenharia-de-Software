from datetime import date, datetime
from pydantic import BaseModel


class ItemContagem(BaseModel):
    nome: str
    quantidade: int


class AtendimentoRelatorio(BaseModel):
    id: int
    registrado_em: datetime
    animal_nome: str
    tutor_nome: str
    veterinario_nome: str
    tipo: str
    diagnostico: str


class ConsultaRelatorio(BaseModel):
    id: int
    data: date
    animal_nome: str
    tutor_nome: str
    veterinario_nome: str
    tipo: str
    status: str


class AnimalRelatorio(BaseModel):
    id: int
    nome: str
    especie: str
    raca: str | None = None
    tutor_nome: str


class ResumoFinanceiro(BaseModel):
    total_recebido: float
    total_pendente: float
    qtd_pagos: int
    qtd_pendentes: int
    ticket_medio: float
    por_forma_pagamento: list[ItemContagem]


class RelatorioGerencialOut(BaseModel):
    inicio: date | None = None
    fim: date | None = None
    gerado_em: datetime

    # Atendimentos
    total_atendimentos: int
    atendimentos_por_veterinario: list[ItemContagem]
    atendimentos: list[AtendimentoRelatorio]

    # Animais cadastrados (cadastro atual da clínica)
    total_animais: int
    animais_por_especie: list[ItemContagem]
    animais: list[AnimalRelatorio]

    # Consultas
    total_consultas: int
    consultas_por_status: list[ItemContagem]
    consultas: list[ConsultaRelatorio]

    # Vacinação
    total_vacinas_aplicadas: int
    vacinas_por_tipo: list[ItemContagem]

    # Financeiro
    financeiro: ResumoFinanceiro
