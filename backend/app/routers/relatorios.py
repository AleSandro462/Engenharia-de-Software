from collections import Counter
from datetime import date, datetime, time

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app import models
from app.schemas.relatorio import (
    AnimalRelatorio,
    AtendimentoRelatorio,
    ConsultaRelatorio,
    ItemContagem,
    RelatorioGerencialOut,
    ResumoFinanceiro,
)

router = APIRouter(prefix="/relatorios", tags=["Relatórios"])


def _contar(valores) -> list[ItemContagem]:
    """Conta as repetições e ordena da maior para a menor quantidade."""
    contagem = Counter(valores)
    return [
        ItemContagem(nome=nome, quantidade=qtd)
        for nome, qtd in sorted(contagem.items(), key=lambda par: (-par[1], par[0]))
    ]


@router.get("/gerencial", response_model=RelatorioGerencialOut)
def relatorio_gerencial(
    inicio: date | None = Query(None, description="Data inicial do período"),
    fim: date | None = Query(None, description="Data final do período"),
    db: Session = Depends(get_db),
):
    """Relatório gerencial (REQ 17): atendimentos, animais cadastrados,
    consultas e dados financeiros. O período filtra tudo, menos os animais
    cadastrados, que mostram o cadastro atual (o animal não guarda data de
    cadastro)."""
    if inicio and fim and inicio > fim:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "A data inicial não pode ser maior que a data final.",
        )

    ini_dt = datetime.combine(inicio, time.min) if inicio else None
    fim_dt = datetime.combine(fim, time.max) if fim else None

    # --- Atendimentos ---
    q_atend = db.query(models.Atendimento)
    if ini_dt:
        q_atend = q_atend.filter(models.Atendimento.registrado_em >= ini_dt)
    if fim_dt:
        q_atend = q_atend.filter(models.Atendimento.registrado_em <= fim_dt)
    atendimentos = q_atend.order_by(models.Atendimento.registrado_em.desc()).all()

    # --- Consultas (as canceladas aparecem, com o status) ---
    q_cons = db.query(models.Consulta)
    if inicio:
        q_cons = q_cons.filter(models.Consulta.data >= inicio)
    if fim:
        q_cons = q_cons.filter(models.Consulta.data <= fim)
    consultas = q_cons.order_by(models.Consulta.data.desc(), models.Consulta.hora_inicio.desc()).all()

    # --- Animais cadastrados ---
    animais = db.query(models.Animal).order_by(models.Animal.nome).all()

    # --- Vacinas aplicadas no período ---
    q_vac = db.query(models.Vacina)
    if inicio:
        q_vac = q_vac.filter(models.Vacina.data_aplicacao >= inicio)
    if fim:
        q_vac = q_vac.filter(models.Vacina.data_aplicacao <= fim)
    vacinas = q_vac.all()

    # --- Financeiro ---
    q_pgto = db.query(models.Pagamento)
    if ini_dt:
        q_pgto = q_pgto.filter(models.Pagamento.registrado_em >= ini_dt)
    if fim_dt:
        q_pgto = q_pgto.filter(models.Pagamento.registrado_em <= fim_dt)
    pagamentos = q_pgto.all()
    pagos = [p for p in pagamentos if p.status == "pago"]
    pendentes = [p for p in pagamentos if p.status == "pendente"]
    total_recebido = round(sum(p.valor for p in pagos), 2)

    financeiro = ResumoFinanceiro(
        total_recebido=total_recebido,
        total_pendente=round(sum(p.valor for p in pendentes), 2),
        qtd_pagos=len(pagos),
        qtd_pendentes=len(pendentes),
        ticket_medio=round(total_recebido / len(pagos), 2) if pagos else 0.0,
        por_forma_pagamento=_contar(p.forma_pagamento for p in pagos),
    )

    return RelatorioGerencialOut(
        inicio=inicio,
        fim=fim,
        gerado_em=datetime.now(),
        total_atendimentos=len(atendimentos),
        atendimentos_por_veterinario=_contar(a.consulta.veterinario.nome for a in atendimentos),
        atendimentos=[
            AtendimentoRelatorio(
                id=a.id,
                registrado_em=a.registrado_em,
                animal_nome=a.consulta.animal.nome,
                tutor_nome=a.consulta.tutor.nome,
                veterinario_nome=a.consulta.veterinario.nome,
                tipo=a.consulta.tipo,
                diagnostico=a.diagnostico,
            )
            for a in atendimentos
        ],
        total_animais=len(animais),
        animais_por_especie=_contar(a.especie for a in animais),
        animais=[
            AnimalRelatorio(
                id=a.id,
                nome=a.nome,
                especie=a.especie,
                raca=a.raca,
                tutor_nome=a.tutor.nome,
            )
            for a in animais
        ],
        total_consultas=len(consultas),
        consultas_por_status=_contar(c.status for c in consultas),
        consultas=[
            ConsultaRelatorio(
                id=c.id,
                data=c.data,
                animal_nome=c.animal.nome,
                tutor_nome=c.tutor.nome,
                veterinario_nome=c.veterinario.nome,
                tipo=c.tipo,
                status=c.status,
            )
            for c in consultas
        ],
        total_vacinas_aplicadas=len(vacinas),
        vacinas_por_tipo=_contar(v.tipo for v in vacinas),
        financeiro=financeiro,
    )
