import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';

export interface LoginPayload {
  email: string;
  senha: string;
}

export interface Usuario {
  id: number;
  nome: string;
  email: string;
  perfil: string;
}

export interface LoginResposta {
  access_token: string;
  token_type: string;
  usuario: Usuario;
}

interface Sessao {
  token: string;
  usuario: Usuario;
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private http = inject(HttpClient);
  private apiUrl = 'http://localhost:8000';
  private readonly storageKey = 'vetcare_sessao';
  // Formato antigo (sem token), apagado ao abrir o sistema
  private readonly storageKeyAntiga = 'vetcare_usuario';

  private readonly permissoes: Record<string, string[]> = {
    veterinario: ['agenda', 'atendimentos', 'prontuarios', 'vacinacao'],
  };

  private readonly sessao = signal<Sessao | null>(this.carregarSessaoSalva());

  usuarioLogado = signal<Usuario | null>(this.sessao()?.usuario ?? null);

  podeAcessar(secao: string): boolean {
    const perfil = this.usuarioLogado()?.perfil?.toLowerCase();
    if (!perfil) return false;
    // Gerenciar usuários (REQ 01) é exclusivo do administrador
    if (secao === 'usuarios') return perfil === 'administrador';
    const permitidas = this.permissoes[perfil];
    return permitidas ? permitidas.includes(secao) : true;
  }

  rotaInicial(): string {
    return this.usuarioLogado()?.perfil === 'veterinario' ? '/agenda' : '/dashboard';
  }

  /** Token enviado pelo interceptor em toda chamada à API (REQ 02). */
  token(): string | null {
    const sessao = this.sessao();
    if (!sessao) return null;
    if (this.expirou(sessao.token)) {
      this.logout();
      return null;
    }
    return sessao.token;
  }

  login(credenciais: LoginPayload): Observable<Usuario> {
    return this.http.post<LoginResposta>(`${this.apiUrl}/usuarios/login`, credenciais).pipe(
      tap((resposta) => this.salvarSessao({ token: resposta.access_token, usuario: resposta.usuario })),
      map((resposta) => resposta.usuario)
    );
  }

  cadastrar(usuario: { nome: string; email: string; senha: string; perfil?: string }): Observable<Usuario> {
    return this.http.post<Usuario>(`${this.apiUrl}/usuarios/`, usuario);
  }

  // REQ 03: pede o link de recuperação (o e-mail é simulado no terminal do back-end)
  recuperarSenha(email: string): Observable<{ mensagem: string }> {
    return this.http.post<{ mensagem: string }>(`${this.apiUrl}/usuarios/recuperar-senha`, { email });
  }

  // REQ 03: define a nova senha com o token do link
  redefinirSenha(token: string, novaSenha: string): Observable<{ mensagem: string }> {
    return this.http.post<{ mensagem: string }>(`${this.apiUrl}/usuarios/redefinir-senha`, {
      token,
      nova_senha: novaSenha,
    });
  }

  // Mantém a sessão em dia quando o próprio usuário logado é alterado
  atualizarSessao(usuario: Usuario): void {
    const sessao = this.sessao();
    if (!sessao || sessao.usuario.id !== usuario.id) return;
    this.salvarSessao({ ...sessao, usuario });
  }

  logout(): void {
    this.sessao.set(null);
    this.usuarioLogado.set(null);
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(this.storageKey);
    }
  }

  podeGerenciarVeterinarios(): boolean {
    const perfil = this.usuarioLogado()?.perfil?.toLowerCase();
    return perfil !== 'veterinario';
  }

  ehVeterinario(): boolean {
    const perfil = this.usuarioLogado()?.perfil?.toLowerCase();
    return perfil === 'veterinario';
  }

  private salvarSessao(sessao: Sessao): void {
    this.sessao.set(sessao);
    this.usuarioLogado.set(sessao.usuario);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(this.storageKey, JSON.stringify(sessao));
    }
  }

  private carregarSessaoSalva(): Sessao | null {
    if (typeof localStorage === 'undefined') return null;
    localStorage.removeItem(this.storageKeyAntiga);
    try {
      const salva = localStorage.getItem(this.storageKey);
      const sessao: Sessao | null = salva ? JSON.parse(salva) : null;
      if (!sessao?.token || !sessao.usuario || this.expirou(sessao.token)) {
        localStorage.removeItem(this.storageKey);
        return null;
      }
      return sessao;
    } catch {
      localStorage.removeItem(this.storageKey);
      return null;
    }
  }

  /** Lê o "exp" do token. Só evita mandar um token já vencido; quem valida
   * de verdade a assinatura e o prazo é o backend. */
  private expirou(token: string): boolean {
    try {
      const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const payload = JSON.parse(atob(base64));
      return typeof payload.exp !== 'number' || payload.exp * 1000 <= Date.now();
    } catch {
      return true;
    }
  }
}
