"""Autenticação por token (REQ 02) e controle de acesso por perfil (ADR 02).

O token segue o formato JWT com assinatura HS256 (HMAC-SHA256), gerado só
com a biblioteca padrão do Python, como na ADR 06 (sem dependências novas).
"""
import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from pathlib import Path

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app import models
from app.database import get_db

DURACAO_TOKEN_SEGUNDOS = 8 * 60 * 60  # um turno de trabalho da clínica

TODOS_OS_PERFIS = ("administrador", "recepcionista", "veterinario")

_ARQUIVO_CHAVE = Path(__file__).resolve().parent.parent / ".jwt_secret"


def _carregar_chave() -> bytes:
    """Usa VETCARE_SECRET_KEY se existir. Senão, gera uma chave aleatória uma
    única vez e guarda em backend/.jwt_secret (fora do git), para os tokens
    continuarem válidos quando o servidor reinicia."""
    chave = os.environ.get("VETCARE_SECRET_KEY")
    if chave:
        return chave.encode()
    if not _ARQUIVO_CHAVE.exists():
        _ARQUIVO_CHAVE.write_text(secrets.token_hex(32), encoding="utf-8")
    return _ARQUIVO_CHAVE.read_text(encoding="utf-8").strip().encode()


_CHAVE = _carregar_chave()
_CABECALHO = {"alg": "HS256", "typ": "JWT"}


def _b64url(dados: bytes) -> str:
    return base64.urlsafe_b64encode(dados).rstrip(b"=").decode()


def _b64url_decode(texto: str) -> bytes:
    return base64.urlsafe_b64decode(texto + "=" * (-len(texto) % 4))


def _assinar(mensagem: str) -> str:
    return _b64url(hmac.new(_CHAVE, mensagem.encode(), hashlib.sha256).digest())


def criar_token(usuario: models.Usuario) -> str:
    agora = int(time.time())
    payload = {
        "sub": str(usuario.id),
        "perfil": usuario.perfil,
        "iat": agora,
        "exp": agora + DURACAO_TOKEN_SEGUNDOS,
    }
    cabecalho = _b64url(json.dumps(_CABECALHO, separators=(",", ":")).encode())
    corpo = _b64url(json.dumps(payload, separators=(",", ":")).encode())
    return f"{cabecalho}.{corpo}.{_assinar(f'{cabecalho}.{corpo}')}"


def ler_token(token: str) -> dict | None:
    """Devolve o payload se o token for íntegro e estiver no prazo; senão None."""
    try:
        cabecalho, corpo, assinatura = token.split(".")
        if not hmac.compare_digest(assinatura, _assinar(f"{cabecalho}.{corpo}")):
            return None
        # Só aceita o algoritmo esperado (evita tokens com "alg": "none")
        if json.loads(_b64url_decode(cabecalho)) != _CABECALHO:
            return None
        payload = json.loads(_b64url_decode(corpo))
        if int(payload["exp"]) < time.time():
            return None
        return payload
    except (ValueError, KeyError, TypeError):
        return None


_bearer = HTTPBearer(auto_error=False)


def _nao_autenticado(mensagem: str) -> HTTPException:
    return HTTPException(
        status.HTTP_401_UNAUTHORIZED, mensagem, headers={"WWW-Authenticate": "Bearer"}
    )


def usuario_atual(
    credenciais: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: Session = Depends(get_db),
) -> models.Usuario:
    """Exige um token válido. Busca o usuário no banco a cada requisição, para
    que exclusão ou troca de perfil valham na hora, sem esperar o token vencer."""
    if credenciais is None:
        raise _nao_autenticado("Faça login para continuar")
    payload = ler_token(credenciais.credentials)
    if payload is None:
        raise _nao_autenticado("Sessão inválida ou expirada. Faça login novamente")
    usuario = db.get(models.Usuario, int(payload["sub"]))
    if usuario is None:
        raise _nao_autenticado("Usuário não encontrado. Faça login novamente")
    return usuario


def exigir_perfil(*perfis: str):
    """Dependência que só deixa passar os perfis informados."""

    def verificar(usuario: models.Usuario = Depends(usuario_atual)) -> models.Usuario:
        if usuario.perfil not in perfis:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Seu perfil não tem acesso a esta operação")
        return usuario

    return verificar


def permitir(leitura: tuple[str, ...] = TODOS_OS_PERFIS, escrita: tuple[str, ...] = TODOS_OS_PERFIS):
    """Regra por módulo: leitura (GET) e escrita (POST, PUT, PATCH, DELETE)
    podem ter perfis diferentes. Usada no include_router do main.py."""

    def verificar(request: Request, usuario: models.Usuario = Depends(usuario_atual)) -> models.Usuario:
        perfis = leitura if request.method in ("GET", "HEAD", "OPTIONS") else escrita
        if usuario.perfil not in perfis:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Seu perfil não tem acesso a esta operação")
        return usuario

    return verificar
