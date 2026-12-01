from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app import models
from app.schemas.notificacao import (
    AlternarAvisadoPayload,
    AnimalOpcaoOut,
    ConsultaAgendadaPendenteOut,
    NotificacaoOut,
    PainelNotificacoesOut,
    VacinacaoLembreteCreate,
)

router = APIRouter(prefix="/notificacoes", tags=["Notificações"])


def _montar_mensagem_consulta(consulta: models.Consulta) -> str:
    data_fmt = consulta.data.strftime("%d/%m/%Y")
    hora_fmt = consulta.hora_inicio.strftime("%H:%M")
    return (
        f"Olá {consulta.tutor.nome}! Lembramos que {consulta.animal.nome} possui "
        f"{consulta.tipo} agendado(a) na VetCare para {data_fmt} às {hora_fmt} "
        f"com Dr(a). {consulta.veterinario.nome}."
    )


@router.get("/animais-opcoes", response_model=list[AnimalOpcaoOut])
def listar_animais_para_lembrete(db: Session = Depends(get_db)):
    animais = db.query(models.Animal).order_by(models.Animal.nome.asc()).all()
    return [
        AnimalOpcaoOut(
            id=a.id,
            nome=a.nome,
            especie=a.especie,
            tutor_nome=a.tutor.nome,
            tutor_telefone=a.tutor.telefone,
        )
        for a in animais
    ]


@router.get("/painel", response_model=PainelNotificacoesOut)
def obter_painel_notificacoes(db: Session = Depends(get_db)):
    consultas = (
        db.query(models.Consulta)
        .filter(models.Consulta.status == "aguardando")
        .order_by(models.Consulta.data.asc(), models.Consulta.hora_inicio.asc())
        .all()
    )

    todas_notificacoes = db.query(models.Notificacao).all()

    enviadas_por_consulta: dict[int, datetime] = {}
    for n in todas_notificacoes:
        if n.tipo == "consulta" and n.consulta_id and n.status == "enviada" and n.enviada_em:
            enviadas_por_consulta[n.consulta_id] = n.enviada_em

    consultas_out: list[ConsultaAgendadaPendenteOut] = []
    for c in consultas:
        ultima_enviada = enviadas_por_consulta.get(c.id)
        consultas_out.append(
            ConsultaAgendadaPendenteOut(
                consulta_id=c.id,
                data=c.data,
                hora_inicio=c.hora_inicio.strftime("%H:%M"),
                tipo=c.tipo,
                animal_id=c.animal_id,
                animal_nome=c.animal.nome,
                tutor_id=c.tutor_id,
                tutor_nome=c.tutor.nome,
                tutor_telefone=c.tutor.telefone,
                tutor_email=c.tutor.email,
                veterinario_nome=c.veterinario.nome,
                mensagem_whatsapp=_montar_mensagem_consulta(c),
                ja_notificada=ultima_enviada is not None,
                ultima_notificacao_em=ultima_enviada,
            )
        )

    vacinacoes = (
        db.query(models.Notificacao)
        .filter(models.Notificacao.tipo == "vacinacao")
        .order_by(models.Notificacao.data_prevista.asc(), models.Notificacao.id.desc())
        .all()
    )

    consultas_nao_notificadas = sum(1 for c in consultas_out if not c.ja_notificada)
    vacinacoes_pendentes = sum(1 for v in vacinacoes if v.status == "pendente")

    return PainelNotificacoesOut(
        total_pendentes=consultas_nao_notificadas + vacinacoes_pendentes,
        consultas_agendadas=consultas_out,
        vacinacoes=vacinacoes,
    )


@router.patch("/consulta/{consulta_id}/avisado")
def alternar_avisado_consulta(
    consulta_id: int,
    dados: AlternarAvisadoPayload,
    db: Session = Depends(get_db),
):
    consulta = db.get(models.Consulta, consulta_id)
    if not consulta:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Consulta não encontrada.")

    registro = (
        db.query(models.Notificacao)
        .filter_by(tipo="consulta", consulta_id=consulta_id)
        .first()
    )

    if dados.avisado:
        if registro:
            registro.status = "enviada"
            registro.enviada_em = datetime.now()
        else:
            db.add(
                models.Notificacao(
                    tipo="consulta",
                    titulo=f"Lembrete de {consulta.tipo} — {consulta.animal.nome}",
                    mensagem=_montar_mensagem_consulta(consulta),
                    canal="WhatsApp",
                    status="enviada",
                    data_prevista=consulta.data,
                    consulta_id=consulta.id,
                    animal_id=consulta.animal_id,
                    tutor_id=consulta.tutor_id,
                    enviada_em=datetime.now(),
                )
            )
    else:
        if registro:
            registro.status = "pendente"
            registro.enviada_em = None

    db.commit()
    return {"consulta_id": consulta_id, "avisado": dados.avisado}


@router.post("/vacinacao", response_model=NotificacaoOut, status_code=status.HTTP_201_CREATED)
def criar_lembrete_vacinacao(
    dados: VacinacaoLembreteCreate,
    db: Session = Depends(get_db),
):
    animal = db.get(models.Animal, dados.animal_id)
    if not animal:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Animal não encontrado.")

    data_fmt = dados.data_prevista.strftime("%d/%m/%Y")
    msg = (
        f"Olá {animal.tutor.nome}! A vacinação ({dados.vacina}) de {animal.nome} "
        f"está prevista para {data_fmt} na VetCare. Entre em contato para confirmar o horário."
    )
    if dados.observacoes and dados.observacoes.strip():
        msg += f" Obs.: {dados.observacoes.strip()}"

    notificacao = models.Notificacao(
        tipo="vacinacao",
        titulo=f"{dados.vacina}",
        mensagem=msg,
        canal="WhatsApp",
        status="pendente",
        data_prevista=dados.data_prevista,
        animal_id=animal.id,
        tutor_id=animal.tutor_id,
        enviada_em=None,
    )
    db.add(notificacao)
    db.commit()
    db.refresh(notificacao)
    return notificacao


@router.patch("/{notificacao_id}/avisado", response_model=NotificacaoOut)
def alternar_avisado_vacinacao(
    notificacao_id: int,
    dados: AlternarAvisadoPayload,
    db: Session = Depends(get_db),
):
    notificacao = db.get(models.Notificacao, notificacao_id)
    if not notificacao:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Lembrete não encontrado.")

    if dados.avisado:
        notificacao.status = "enviada"
        notificacao.enviada_em = datetime.now()
    else:
        notificacao.status = "pendente"
        notificacao.enviada_em = None

    db.commit()
    db.refresh(notificacao)
    return notificacao


@router.delete("/{notificacao_id}")
def remover_notificacao(notificacao_id: int, db: Session = Depends(get_db)):
    notificacao = db.get(models.Notificacao, notificacao_id)
    if not notificacao:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Registro não encontrado.")
    db.delete(notificacao)
    db.commit()
    return {"mensagem": "Registro removido."}