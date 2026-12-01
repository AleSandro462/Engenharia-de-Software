from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field

Perfil = Literal["administrador", "recepcionista", "veterinario"]


class UsuarioCreate(BaseModel):
    nome: str = Field(min_length=1, max_length=120)
    email: EmailStr
    senha: str = Field(min_length=6, max_length=72)


class UsuarioUpdate(BaseModel):
    """Alteração feita pelo administrador. Campos omitidos não mudam."""
    nome: Optional[str] = Field(default=None, min_length=1, max_length=120)
    email: Optional[EmailStr] = None
    perfil: Optional[Perfil] = None
    # Senha só muda se for informada
    senha: Optional[str] = Field(default=None, min_length=6, max_length=72)


class UsuarioLogin(BaseModel):
    email: EmailStr
    senha: str


class UsuarioResponse(BaseModel):
    id: int
    nome: str
    email: EmailStr
    perfil: str
    model_config = ConfigDict(from_attributes=True)


class RecuperarSenhaIn(BaseModel):
    email: EmailStr


class RedefinirSenhaIn(BaseModel):
    token: str = Field(min_length=1, max_length=200)
    nova_senha: str = Field(min_length=6, max_length=72)


class MensagemResponse(BaseModel):
    mensagem: str


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    usuario: UsuarioResponse
