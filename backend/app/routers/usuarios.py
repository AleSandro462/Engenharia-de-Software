import hashlib
import hmac
import secrets
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import get_db
from app import models
from app.schemas.usuario import LoginResponse, UsuarioCreate, UsuarioLogin, UsuarioResponse, UsuarioUpdate
from app.seguranca import criar_token, exigir_perfil, usuario_atual

router = APIRouter(prefix="/usuarios", tags=["Usuarios"])

# Gerenciar usuários (REQ 01) é exclusivo do administrador
somente_admin = [Depends(exigir_perfil("administrador"))]


def gerar_hash(senha: str) -> str:
    salt = secrets.token_hex(16)
    h = hashlib.pbkdf2_hmac("sha256", senha.encode(), salt.encode(), 200_000)
    return f"{salt}${h.hex()}"


def conferir_senha(senha: str, armazenado: str) -> bool:
    salt, hash_salvo = armazenado.split("$")
    h = hashlib.pbkdf2_hmac("sha256", senha.encode(), salt.encode(), 200_000)
    return hmac.compare_digest(h.hex(), hash_salvo)


def buscar_por_email(db: Session, email: str):
    return db.query(models.Usuario).filter(func.lower(models.Usuario.email) == email).first()


def email_de_veterinario(db: Session, email: str) -> bool:
    return (
        db.query(models.Veterinario)
        .filter(func.lower(models.Veterinario.email) == email)
        .first()
        is not None
    )


def buscar_ou_404(db: Session, usuario_id: int) -> models.Usuario:
    usuario = db.get(models.Usuario, usuario_id)
    if not usuario:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Usuário não encontrado")
    return usuario


def eh_ultimo_admin(db: Session, usuario: models.Usuario) -> bool:
    if usuario.perfil != "administrador":
        return False
    total = db.query(models.Usuario).filter(models.Usuario.perfil == "administrador").count()
    return total <= 1


# REQ 01 - inclusão
@router.post("/", response_model=UsuarioResponse, status_code=status.HTTP_201_CREATED)
def cadastrar(dados: UsuarioCreate, db: Session = Depends(get_db)):
    email = dados.email.strip().lower()
    if buscar_por_email(db, email):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "E-mail já cadastrado")

    # ADR 07: o perfil veterinário vem do pré-cadastro na tela de Veterinários
    usuario = models.Usuario(
        nome=dados.nome.strip(),
        email=email,
        senha_hash=gerar_hash(dados.senha),
        perfil="veterinario" if email_de_veterinario(db, email) else "recepcionista",
    )
    db.add(usuario)
    db.commit()
    db.refresh(usuario)
    return usuario


# REQ 02 - dados de quem está logado (valida o token salvo no navegador)
@router.get("/me", response_model=UsuarioResponse)
def eu(usuario: models.Usuario = Depends(usuario_atual)):
    return usuario


# REQ 01 - consulta
@router.get("/", response_model=list[UsuarioResponse], dependencies=somente_admin)
def listar(db: Session = Depends(get_db)):
    return db.query(models.Usuario).order_by(models.Usuario.nome).all()


@router.get("/{usuario_id}", response_model=UsuarioResponse, dependencies=somente_admin)
def consultar(usuario_id: int, db: Session = Depends(get_db)):
    return buscar_ou_404(db, usuario_id)


# REQ 01 - alteração
@router.put("/{usuario_id}", response_model=UsuarioResponse, dependencies=somente_admin)
def alterar(usuario_id: int, dados: UsuarioUpdate, db: Session = Depends(get_db)):
    usuario = buscar_ou_404(db, usuario_id)

    novo_email = dados.email.strip().lower() if dados.email is not None else usuario.email
    novo_perfil = dados.perfil if dados.perfil is not None else usuario.perfil

    if novo_email != usuario.email:
        outro = buscar_por_email(db, novo_email)
        if outro and outro.id != usuario.id:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "E-mail já cadastrado")

    if novo_perfil == "veterinario" and not email_de_veterinario(db, novo_email):
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "O perfil veterinário exige um veterinário cadastrado com o mesmo e-mail",
        )

    if novo_perfil != "administrador" and eh_ultimo_admin(db, usuario):
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "Não é possível alterar o perfil do único administrador",
        )

    if dados.nome is not None:
        usuario.nome = dados.nome.strip()
    usuario.email = novo_email
    usuario.perfil = novo_perfil
    if dados.senha:
        usuario.senha_hash = gerar_hash(dados.senha)

    db.commit()
    db.refresh(usuario)
    return usuario


# REQ 01 - exclusão
@router.delete("/{usuario_id}", status_code=status.HTTP_204_NO_CONTENT, dependencies=somente_admin)
def excluir(usuario_id: int, db: Session = Depends(get_db)):
    usuario = buscar_ou_404(db, usuario_id)
    if eh_ultimo_admin(db, usuario):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Não é possível excluir o único administrador")
    db.delete(usuario)
    db.commit()


# REQ 02 - login: confere as credenciais e devolve um token de acesso
@router.post("/login", response_model=LoginResponse)
def login(dados: UsuarioLogin, db: Session = Depends(get_db)):
    email = dados.email.strip().lower()
    usuario = buscar_por_email(db, email)
    if not usuario or not conferir_senha(dados.senha, usuario.senha_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "E-mail ou senha incorretos")
    return LoginResponse(access_token=criar_token(usuario), usuario=usuario)
