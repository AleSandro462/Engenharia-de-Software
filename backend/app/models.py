from datetime import datetime
from sqlalchemy import Column, Integer, String, Date, Time, Text, ForeignKey, DateTime, Float, Boolean
from sqlalchemy.orm import relationship
from app.database import Base


class Tutor(Base):
    __tablename__ = "tutores"

    id = Column(Integer, primary_key=True, index=True)
    nome = Column(String(120), nullable=False)
    cpf = Column(String(14), unique=True, nullable=False)
    telefone = Column(String(20), nullable=False)
    email = Column(String(120), nullable=True)
    endereco = Column(String(255), nullable=True)

    animais = relationship("Animal", back_populates="tutor", cascade="all, delete-orphan")


class Animal(Base):
    __tablename__ = "animais"

    id = Column(Integer, primary_key=True, index=True)
    nome = Column(String(80), nullable=False)
    especie = Column(String(50), nullable=False)
    raca = Column(String(80), nullable=True)
    sexo = Column(String(1), nullable=False)
    data_nascimento = Column(Date, nullable=True)
    tutor_id = Column(Integer, ForeignKey("tutores.id"), nullable=False)

    tutor = relationship("Tutor", back_populates="animais")
    # Excluir o animal apaga as vacinas dele (REQ 12), sem deixar registro órfão
    vacinas = relationship("Vacina", back_populates="animal", cascade="all, delete-orphan")


    
class Usuario(Base):
    __tablename__ = "usuarios"

    id = Column(Integer, primary_key=True, index=True)
    nome = Column(String(120), nullable=False)
    email = Column(String(120), unique=True, nullable=False)
    senha_hash = Column(String(255), nullable=False)
    perfil = Column(String(20), nullable=False, default="recepcionista")


class Veterinario(Base):
    __tablename__ = "veterinarios"
     
    id = Column(Integer, primary_key=True, index=True) 
    nome = Column(String, index=True, nullable=False) 
    crmv = Column(String, unique=True, index=True, nullable=False) 
    telefone = Column(String, nullable=True)
    email = Column(String, unique=True, index=True, nullable=False)
    especialidade = Column(String, nullable=True)


class Consulta(Base):
    __tablename__ = "consultas"

    id = Column(Integer, primary_key=True, index=True)
    animal_id = Column(Integer, ForeignKey("animais.id"), nullable=False)
    tutor_id = Column(Integer, ForeignKey("tutores.id"), nullable=False)
    veterinario_id = Column(Integer, ForeignKey("veterinarios.id"), nullable=False, index=True)
    data = Column(Date, nullable=False, index=True)
    hora_inicio = Column(Time, nullable=False)
    duracao_min = Column(Integer, nullable=False, default=30)
    tipo = Column(String(60), nullable=False, default="Consulta")
    observacoes = Column(Text, nullable=True)
    status = Column(String(20), nullable=False, default="aguardando")
    motivo_cancelamento = Column(Text, nullable=True)

    animal = relationship("Animal")
    tutor = relationship("Tutor")
    veterinario = relationship("Veterinario")
    @property
    def animal_nome(self) -> str:
            return self.animal.nome
    
    @property
    def tutor_nome(self) -> str:
            return self.tutor.nome

class Atendimento(Base):
     __tablename__ = "atendimentos"

     id = Column(Integer, primary_key=True, index=True)
     consulta_id = Column(Integer, ForeignKey("consultas.id"), unique=True, nullable=False)
     diagnostico = Column(Text, nullable=False)
     observacoes = Column(Text, nullable=True)
     procedimentos = Column(Text, nullable=True)
     registrado_em = Column(DateTime, nullable=False, default=datetime.now)

     consulta = relationship("Consulta")

class Prescricao(Base):
    __tablename__ = "prescricoes"

    id = Column(Integer, primary_key=True, index=True)
    atendimento_id = Column(Integer, ForeignKey("atendimentos.id"), nullable=False, index=True)
    medicamento = Column(String(120), nullable=False)
    dosagem = Column(String(80), nullable=False)
    posologia = Column(String(160), nullable=False)
    duracao = Column(String(80), nullable=True)
    observacoes = Column(Text, nullable=True)
    emitida_em = Column(DateTime, nullable=False, default=datetime.now)

    atendimento = relationship("Atendimento")

    @property
    def animal_nome(self) -> str:
        return self.atendimento.consulta.animal.nome

    @property
    def tutor_nome(self) -> str:
        return self.atendimento.consulta.tutor.nome

    @property
    def veterinario_nome(self) -> str:
        return self.atendimento.consulta.veterinario.nome

    @property
    def veterinario_crmv(self) -> str:
        return self.atendimento.consulta.veterinario.crmv

    @property
    def diagnostico(self) -> str:
        return self.atendimento.diagnostico


class Vacina(Base):
    """Vacina aplicada em um animal (REQ 12)."""
    __tablename__ = "vacinas"

    id = Column(Integer, primary_key=True, index=True)
    animal_id = Column(Integer, ForeignKey("animais.id"), nullable=False, index=True)
    tipo = Column(String(100), nullable=False)
    data_aplicacao = Column(Date, nullable=False)
    data_proxima_dose = Column(Date, nullable=True)
    observacoes = Column(Text, nullable=True)
    registrada_em = Column(DateTime, nullable=False, default=datetime.now)

    animal = relationship("Animal", back_populates="vacinas")

    @property
    def animal_nome(self) -> str:
        return self.animal.nome

    @property
    def animal_especie(self) -> str:
        return self.animal.especie

    @property
    def tutor_nome(self) -> str:
        return self.animal.tutor.nome


class Pagamento(Base):
    __tablename__ = "pagamentos"

    id = Column(Integer, primary_key=True, index=True)
    consulta_id = Column(Integer, ForeignKey("consultas.id"), unique=True, nullable=False, index=True)
    valor = Column(Float, nullable=False)
    forma_pagamento = Column(String(40), nullable=False)
    status = Column(String(20), nullable=False, default="pago")
    observacoes = Column(Text, nullable=True)
    registrado_em = Column(DateTime, nullable=False, default=datetime.now)

    consulta = relationship("Consulta")

    @property
    def animal_nome(self) -> str:
        return self.consulta.animal.nome

    @property
    def tutor_nome(self) -> str:
        return self.consulta.tutor.nome

    @property
    def veterinario_nome(self) -> str:
        return self.consulta.veterinario.nome

    @property
    def tipo_atendimento(self) -> str:
        return self.consulta.tipo

    @property
    def data_consulta(self):
        return self.consulta.data


class Notificacao(Base):
    __tablename__ = "notificacoes"

    id = Column(Integer, primary_key=True, index=True)
    tipo = Column(String(30), nullable=False)  # "consulta" ou "vacinacao"
    titulo = Column(String(140), nullable=False)
    mensagem = Column(Text, nullable=False)
    canal = Column(String(30), nullable=False, default="WhatsApp")
    status = Column(String(20), nullable=False, default="pendente")  # "pendente" ou "enviada"
    data_prevista = Column(Date, nullable=False)
    consulta_id = Column(Integer, ForeignKey("consultas.id"), nullable=True, index=True)
    animal_id = Column(Integer, ForeignKey("animais.id"), nullable=False, index=True)
    tutor_id = Column(Integer, ForeignKey("tutores.id"), nullable=False, index=True)
    criada_em = Column(DateTime, nullable=False, default=datetime.now)
    enviada_em = Column(DateTime, nullable=True)

    consulta = relationship("Consulta")
    animal = relationship("Animal")
    tutor = relationship("Tutor")

    @property
    def animal_nome(self) -> str:
        return self.animal.nome

    @property
    def tutor_nome(self) -> str:
        return self.tutor.nome

    @property
    def tutor_telefone(self) -> str:
        return self.tutor.telefone

    @property
    def tutor_email(self) -> str | None:
        return self.tutor.email
class RecuperacaoSenha(Base):
    """Pedido de recuperação de senha (REQ 03). Guarda só o hash do token."""
    __tablename__ = "recuperacoes_senha"

    id = Column(Integer, primary_key=True, index=True)
    usuario_id = Column(Integer, ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False, index=True)
    token_hash = Column(String(64), nullable=False, unique=True, index=True)
    expira_em = Column(DateTime, nullable=False)
    usado = Column(Boolean, nullable=False, default=False)
