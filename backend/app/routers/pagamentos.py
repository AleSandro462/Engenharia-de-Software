from datetime import date, datetime, time
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app import models
from app.schemas.pagamento import DashboardFinanceiroOut, EvolucaoDiariaItem, PagamentoCreate, PagamentoOut, ResumoFormaPagamento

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


@router.get("/dashboard", response_model=DashboardFinanceiroOut)
def obter_dashboard_financeiro(
    inicio: date | None = Query(None, description="Data inicial do período"),
    fim: date | None = Query(None, description="Data final do período"),
    db: Session = Depends(get_db),
):
    if inicio and fim and inicio > fim:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "A data inicial não pode ser maior que a data final.",
        )

    # 1. Filtrar pagamentos no período
    q_pgto = db.query(models.Pagamento)
    if inicio:
        q_pgto = q_pgto.filter(
            models.Pagamento.registrado_em >= datetime.combine(inicio, time.min)
        )
    if fim:
        q_pgto = q_pgto.filter(
            models.Pagamento.registrado_em <= datetime.combine(fim, time.max)
        )
    pagamentos = q_pgto.order_by(models.Pagamento.registrado_em.desc()).all()

    pagos = [p for p in pagamentos if p.status == "pago"]
    pendentes = [p for p in pagamentos if p.status == "pendente"]

    total_recebido = round(sum(p.valor for p in pagos), 2)
    total_pendente = round(sum(p.valor for p in pendentes), 2)
    qtd_pagos = len(pagos)
    ticket_medio = round(total_recebido / qtd_pagos, 2) if qtd_pagos > 0 else 0.0

    # 2. Filtrar atendimentos realizados no período
    q_atend = db.query(models.Atendimento)
    if inicio:
        q_atend = q_atend.filter(
            models.Atendimento.registrado_em >= datetime.combine(inicio, time.min)
        )
    if fim:
        q_atend = q_atend.filter(
            models.Atendimento.registrado_em <= datetime.combine(fim, time.max)
        )
    atendimentos = q_atend.all()
    qtd_atendimentos = len(atendimentos)

    # 3. Filtrar consultas agendadas (não canceladas) no período
    q_cons = db.query(models.Consulta).filter(models.Consulta.status != "cancelada")
    if inicio:
        q_cons = q_cons.filter(models.Consulta.data >= inicio)
    if fim:
        q_cons = q_cons.filter(models.Consulta.data <= fim)
    consultas = q_cons.all()
    qtd_consultas = len(consultas)
    qtd_aguardando = sum(1 for c in consultas if c.status == "aguardando")

    # 4. Distribuição dos valores recebidos por forma de pagamento
    formas_padrao = ["Pix", "Cartão de Crédito", "Cartão de Débito", "Dinheiro"]
    resumo_formas: list[ResumoFormaPagamento] = []
    for forma in formas_padrao:
        itens_forma = [p for p in pagos if p.forma_pagamento == forma]
        subtotal = round(sum(p.valor for p in itens_forma), 2)
        perc = round((subtotal / total_recebido) * 100, 1) if total_recebido > 0 else 0.0
        resumo_formas.append(
            ResumoFormaPagamento(
                forma_pagamento=forma,
                quantidade=len(itens_forma),
                total=subtotal,
                percentual=perc,
            )
        )

    # 5. Evolução diária (Receita recebida x Atendimentos realizados por dia)
    mapa_dias: dict[date, dict[str, float | int]] = {}
    for p in pagos:
        dia = p.registrado_em.date()
        if dia not in mapa_dias:
            mapa_dias[dia] = {"valor": 0.0, "atendimentos": 0}
        mapa_dias[dia]["valor"] = round(float(mapa_dias[dia]["valor"]) + p.valor, 2)

    for a in atendimentos:
        dia = a.registrado_em.date()
        if dia not in mapa_dias:
            mapa_dias[dia] = {"valor": 0.0, "atendimentos": 0}
        mapa_dias[dia]["atendimentos"] = int(mapa_dias[dia]["atendimentos"]) + 1

    evolucao_diaria = [
        EvolucaoDiariaItem(
            data=dia,
            valor_recebido=float(mapa_dias[dia]["valor"]),
            qtd_atendimentos=int(mapa_dias[dia]["atendimentos"]),
        )
        for dia in sorted(mapa_dias.keys())
    ]

    return DashboardFinanceiroOut(
        inicio=inicio,
        fim=fim,
        total_recebido=total_recebido,
        total_pendente=total_pendente,
        qtd_pagamentos_pagos=qtd_pagos,
        qtd_pagamentos_pendentes=len(pendentes),
        qtd_atendimentos_realizados=qtd_atendimentos,
        qtd_consultas_periodo=qtd_consultas,
        qtd_consultas_aguardando=qtd_aguardando,
        ticket_medio=ticket_medio,
        por_forma_pagamento=resumo_formas,
        evolucao_diaria=evolucao_diaria,
        ultimos_pagamentos=pagamentos[:10],
    )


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