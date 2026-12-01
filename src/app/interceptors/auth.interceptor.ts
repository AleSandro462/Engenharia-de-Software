import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth';

// Os services usam localhost e 127.0.0.1; o token só vai para a nossa API
const ORIGENS_DA_API = ['http://localhost:8000', 'http://127.0.0.1:8000'];

function ehChamadaDaApi(url: string): boolean {
  return ORIGENS_DA_API.some((origem) => url.startsWith(origem));
}

/**
 * REQ 02: envia o token no cabeçalho Authorization de toda chamada à API.
 * Se a API responder 401 (token vencido, inválido ou usuário removido),
 * encerra a sessão e volta para o login.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!ehChamadaDaApi(req.url)) return next(req);

  const auth = inject(AuthService);
  const router = inject(Router);

  const token = auth.token();
  const requisicao = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(requisicao).pipe(
    catchError((erro: unknown) => {
      // No login, 401 é só senha errada; a própria tela mostra a mensagem
      const ehLogin = req.url.endsWith('/usuarios/login');
      if (erro instanceof HttpErrorResponse && erro.status === 401 && !ehLogin) {
        auth.logout();
        router.navigate(['/login'], { queryParams: { sessao: 'expirada' } });
      }
      return throwError(() => erro);
    })
  );
};
