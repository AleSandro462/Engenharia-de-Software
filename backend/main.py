from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import engine, Base
from app import models
from app.routers import consultas, tutores, usuarios, veterinarios, atendimentos, prontuarios, prescricoes, pagamentos

Base.metadata.create_all(bind=engine)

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

app.include_router(tutores.router)
app.include_router(usuarios.router)
app.include_router(consultas.router)
app.include_router(veterinarios.router)
app.include_router(atendimentos.router)
app.include_router(prontuarios.router)
app.include_router(prescricoes.router)
app.include_router(pagamentos.router)
@app.get("/")
def home():
    return {"mensagem": "Vetcare API no ar"}