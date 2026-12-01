from datetime import date, datetime
from typing import Optional
from pydantic import BaseModel, field_validator

class PagamentoCreate(BaseModel):
    consulta_id: int
    valor: float
    forma_pagamento: str
    status: str = "pago"
    observacoes: Optional[str] = None

    @field_validator("valor")
    @classmethod
    def validar_valor(cls, v: float) -> float:
        if v <= 0:
            raise ValueError("O valor do pagamento deve ser maior que zero.")
        return round(v, 2)

    @field_validator("forma_pagamento")
    @classmethod
    def validar_forma(cls, v: str) -> str:
        v = v.strip()
        permitidas = {"Pix", "Cartão de Crédito", "Cartão de Débito", "Dinheiro"}
        if v not in permitidas:
            raise ValueError("Forma de pagamento inválida.")
        return v

    @field_validator("status")
    @classmethod
    def validar_status(cls, v: str) -> str:
        v = v.strip().lower()
        if v not in ("pago", "pendente"):
            raise ValueError("Status deve ser 'pago' ou 'pendente'.")
        return v

class PagamentoOut(BaseModel):
    id: int
    consulta_id: int
    valor: float
    forma_pagamento: str
    status: str
    observacoes: Optional[str] = None
    registrado_em: datetime
    animal_nome: str
    tutor_nome: str
    veterinario_nome: str
    tipo_atendimento: str
    data_consulta: date

    class Config:
        from_attributes = True


class ResumoFormaPagamento(BaseModel):
    forma_pagamento: str
    quantidade: int
    total: float
    percentual: float


class EvolucaoDiariaItem(BaseModel):
    data: date
    valor_recebido: float
    qtd_atendimentos: int


class DashboardFinanceiroOut(BaseModel):
    inicio: Optional[date] = None
    fim: Optional[date] = None
    total_recebido: float
    total_pendente: float
    qtd_pagamentos_pagos: int
    qtd_pagamentos_pendentes: int
    qtd_atendimentos_realizados: int
    qtd_consultas_periodo: int
    qtd_consultas_aguardando: int
    ticket_medio: float
    por_forma_pagamento: list[ResumoFormaPagamento]
    evolucao_diaria: list[EvolucaoDiariaItem]
    ultimos_pagamentos: list[PagamentoOut]