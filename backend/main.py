from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import engine, Base, SessionLocal
from app import models

from app.routers import consultas, tutores, usuarios, veterinarios, atendimentos, prontuarios, prescricoes, pagamentos, vacinas, relatorios, notificacoes

from app.routers.usuarios import gerar_hash
from app.seguranca import permitir

Base.metadata.create_all(bind=engine)
ADMIN_EMAIL = "admin@vetcare.com"
ADMIN_SENHA = "321321"


def criar_admin():
    db = SessionLocal()
    try:
        tem_admin = db.query(models.Usuario).filter_by(perfil="administrador").first()
        email_ocupado = db.query(models.Usuario).filter_by(email=ADMIN_EMAIL).first()
        if not tem_admin and not email_ocupado:
            db.add(models.Usuario(
                nome="Administrador",
                email=ADMIN_EMAIL,
                senha_hash=gerar_hash(ADMIN_SENHA),
                perfil="administrador",
            ))
            db.commit()
    finally:
        db.close()


criar_admin()

app = FastAPI(title="Vetcare - API")

# Libera o acesso para o Angular
origins = [
    "http://localhost:4200",
    "http://127.0.0.1:4200",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Controle de acesso por perfil (ADR 02), espelhando as telas do front.
# Toda rota exige token, exceto cadastro e login (ficam em usuarios.py).
ADMIN, RECEPCAO, VET = "administrador", "recepcionista", "veterinario"

app.include_router(usuarios.router)  # regras por rota dentro do próprio router
app.include_router(tutores.router, dependencies=[Depends(permitir(escrita=(ADMIN, RECEPCAO)))])
app.include_router(veterinarios.router, dependencies=[Depends(permitir(escrita=(ADMIN, RECEPCAO)))])
app.include_router(consultas.router, dependencies=[Depends(permitir())])
app.include_router(prontuarios.router, dependencies=[Depends(permitir())])
# Só o veterinário registra atendimento e emite prescrição (REQ 10 e 13)
app.include_router(atendimentos.router, dependencies=[Depends(permitir(escrita=(VET,)))])
app.include_router(prescricoes.router, dependencies=[Depends(permitir(escrita=(VET,)))])
# O veterinário não acessa o financeiro
app.include_router(pagamentos.router, dependencies=[Depends(permitir(leitura=(ADMIN, RECEPCAO), escrita=(ADMIN, RECEPCAO)))])

# Vacinação (REQ 12): qualquer perfil registra e consulta
app.include_router(vacinas.router, dependencies=[Depends(permitir())])
# Relatórios gerenciais (REQ 17) trazem dados financeiros: só administrador e recepcionista
app.include_router(relatorios.router, dependencies=[Depends(permitir(leitura=(ADMIN, RECEPCAO), escrita=(ADMIN, RECEPCAO)))])
# Notificações ao tutor (REQ 16)
app.include_router(notificacoes.router, dependencies=[Depends(permitir())])

@app.get("/")
def home():
    return {"mensagem": "Vetcare API no ar"}