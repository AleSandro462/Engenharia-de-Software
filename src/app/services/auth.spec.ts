import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { AuthService, Usuario } from './auth';
import { authInterceptor } from '../interceptors/auth.interceptor';

const API = 'http://localhost:8000';
const ADMIN: Usuario = { id: 1, nome: 'Administrador', email: 'admin@vetcare.com', perfil: 'administrador' };

// Monta um token no formato JWT só com o "exp"; a assinatura quem confere é o backend
function tokenQueVenceEm(segundos: number): string {
  const b64url = (obj: object) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const exp = Math.floor(Date.now() / 1000) + segundos;
  return `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url({ sub: '1', exp })}.assinatura`;
}

function configurar() {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([authInterceptor])),
      provideHttpClientTesting(),
      { provide: Router, useValue: { navigate: vi.fn() } },
    ],
  });
  return {
    auth: TestBed.inject(AuthService),
    http: TestBed.inject(HttpTestingController),
    client: TestBed.inject(HttpClient),
    router: TestBed.inject(Router),
  };
}

describe('AuthService (REQ 02)', () => {
  beforeEach(() => localStorage.clear());

  it('guarda token e usuário no login', () => {
    const { auth, http } = configurar();
    const token = tokenQueVenceEm(3600);
    let recebido: Usuario | undefined;

    auth.login({ email: 'admin@vetcare.com', senha: '321321' }).subscribe((u) => (recebido = u));
    http.expectOne(`${API}/usuarios/login`).flush({ access_token: token, token_type: 'bearer', usuario: ADMIN });

    expect(recebido).toEqual(ADMIN);
    expect(auth.usuarioLogado()).toEqual(ADMIN);
    expect(auth.token()).toBe(token);
    expect(JSON.parse(localStorage.getItem('vetcare_sessao')!).token).toBe(token);
  });

  it('restaura a sessão salva ao abrir o sistema', () => {
    const token = tokenQueVenceEm(3600);
    localStorage.setItem('vetcare_sessao', JSON.stringify({ token, usuario: ADMIN }));
    const { auth } = configurar();
    expect(auth.usuarioLogado()).toEqual(ADMIN);
    expect(auth.token()).toBe(token);
  });

  it('descarta sessão com token vencido', () => {
    localStorage.setItem('vetcare_sessao', JSON.stringify({ token: tokenQueVenceEm(-10), usuario: ADMIN }));
    const { auth } = configurar();
    expect(auth.usuarioLogado()).toBeNull();
    expect(localStorage.getItem('vetcare_sessao')).toBeNull();
  });

  it('descarta a sessão antiga, sem token', () => {
    localStorage.setItem('vetcare_usuario', JSON.stringify(ADMIN));
    const { auth } = configurar();
    expect(auth.usuarioLogado()).toBeNull();
    expect(localStorage.getItem('vetcare_usuario')).toBeNull();
  });

  it('logout limpa tudo', () => {
    localStorage.setItem('vetcare_sessao', JSON.stringify({ token: tokenQueVenceEm(3600), usuario: ADMIN }));
    const { auth } = configurar();
    auth.logout();
    expect(auth.usuarioLogado()).toBeNull();
    expect(auth.token()).toBeNull();
    expect(localStorage.getItem('vetcare_sessao')).toBeNull();
  });
});

describe('authInterceptor (REQ 02)', () => {
  beforeEach(() => localStorage.clear());

  it('envia o token nas chamadas à API', () => {
    const token = tokenQueVenceEm(3600);
    localStorage.setItem('vetcare_sessao', JSON.stringify({ token, usuario: ADMIN }));
    const { client, http } = configurar();

    client.get(`${API}/tutores/`).subscribe();
    client.get('http://127.0.0.1:8000/consultas/').subscribe();

    expect(http.expectOne(`${API}/tutores/`).request.headers.get('Authorization')).toBe(`Bearer ${token}`);
    expect(http.expectOne('http://127.0.0.1:8000/consultas/').request.headers.get('Authorization')).toBe(
      `Bearer ${token}`
    );
  });

  it('não envia o token para outros sites', () => {
    localStorage.setItem('vetcare_sessao', JSON.stringify({ token: tokenQueVenceEm(3600), usuario: ADMIN }));
    const { client, http } = configurar();
    client.get('https://exemplo.com/dados').subscribe();
    expect(http.expectOne('https://exemplo.com/dados').request.headers.has('Authorization')).toBe(false);
  });

  it('com 401 da API, encerra a sessão e volta ao login', () => {
    localStorage.setItem('vetcare_sessao', JSON.stringify({ token: tokenQueVenceEm(3600), usuario: ADMIN }));
    const { auth, client, http, router } = configurar();

    client.get(`${API}/tutores/`).subscribe({ error: () => {} });
    http.expectOne(`${API}/tutores/`).flush({ detail: 'Sessão inválida' }, { status: 401, statusText: 'Unauthorized' });

    expect(auth.usuarioLogado()).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith(['/login'], { queryParams: { sessao: 'expirada' } });
  });

  it('401 no login (senha errada) não redireciona', () => {
    const { auth, http, router } = configurar();
    auth.login({ email: 'a@a.com', senha: 'errada' }).subscribe({ error: () => {} });
    http.expectOne(`${API}/usuarios/login`).flush({ detail: 'E-mail ou senha incorretos' }, { status: 401, statusText: 'Unauthorized' });
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('403 (perfil sem permissão) não derruba a sessão', () => {
    localStorage.setItem('vetcare_sessao', JSON.stringify({ token: tokenQueVenceEm(3600), usuario: ADMIN }));
    const { auth, client, http } = configurar();
    client.get(`${API}/pagamentos/`).subscribe({ error: () => {} });
    http.expectOne(`${API}/pagamentos/`).flush({ detail: 'Sem acesso' }, { status: 403, statusText: 'Forbidden' });
    expect(auth.usuarioLogado()).toEqual(ADMIN);
  });
});
