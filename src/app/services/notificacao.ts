import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

export interface NotificacaoOut {
  id: number;
  tipo: 'consulta' | 'vacinacao';
  titulo: string;
  mensagem: string;
  canal: string;
  status: 'pendente' | 'enviada';
  data_prevista: string;
  consulta_id: number | null;
  animal_id: number;
  tutor_id: number;
  criada_em: string;
  enviada_em: string | null;
  animal_nome: string;
  tutor_nome: string;
  tutor_telefone: string;
  tutor_email: string | null;
}

export interface ConsultaAgendadaPendenteOut {
  consulta_id: number;
  data: string;
  hora_inicio: string;
  tipo: string;
  animal_id: number;
  animal_nome: string;
  tutor_id: number;
  tutor_nome: string;
  tutor_telefone: string;
  tutor_email: string | null;
  veterinario_nome: string;
  mensagem_whatsapp: string;
  ja_notificada: boolean;
  ultima_notificacao_em: string | null;
}

export interface AnimalOpcaoOut {
  id: number;
  nome: string;
  especie: string;
  tutor_nome: string;
  tutor_telefone: string;
}

export interface PainelNotificacoesOut {
  total_pendentes: number;
  consultas_agendadas: ConsultaAgendadaPendenteOut[];
  vacinacoes: NotificacaoOut[];
}

export interface VacinacaoLembretePayload {
  animal_id: number;
  vacina: string;
  data_prevista: string;
  observacoes?: string | null;
}

@Injectable({
  providedIn: 'root',
})
export class NotificacaoService {
  private http = inject(HttpClient);
  private apiUrl = 'http://localhost:8000/notificacoes';

  totalPendentes = signal<number>(0);

  obterPainel(): Observable<PainelNotificacoesOut> {
    return this.http.get<PainelNotificacoesOut>(`${this.apiUrl}/painel`).pipe(
      tap((painel) => this.totalPendentes.set(painel.total_pendentes))
    );
  }

  atualizarContador(): void {
    this.obterPainel().subscribe({ error: () => {} });
  }

  listarAnimaisOpcoes(): Observable<AnimalOpcaoOut[]> {
    return this.http.get<AnimalOpcaoOut[]>(`${this.apiUrl}/animais-opcoes`);
  }

  alternarAvisadoConsulta(consultaId: number, avisado: boolean): Observable<any> {
    return this.http.patch(`${this.apiUrl}/consulta/${consultaId}/avisado`, { avisado });
  }

  criarLembreteVacinacao(dados: VacinacaoLembretePayload): Observable<NotificacaoOut> {
    return this.http.post<NotificacaoOut>(`${this.apiUrl}/vacinacao`, dados);
  }

  alternarAvisadoVacinacao(notificacaoId: number, avisado: boolean): Observable<NotificacaoOut> {
    return this.http.patch<NotificacaoOut>(`${this.apiUrl}/${notificacaoId}/avisado`, { avisado });
  }

  remover(notificacaoId: number): Observable<{ mensagem: string }> {
    return this.http.delete<{ mensagem: string }>(`${this.apiUrl}/${notificacaoId}`);
  }

  abrirWhatsApp(telefone: string, mensagem: string): void {
    const digitos = (telefone || '').replace(/\D/g, '');
    if (!digitos) return;
    const numeroComDdi = digitos.length <= 11 ? `55${digitos}` : digitos;
    const url = `https://wa.me/${numeroComDdi}?text=${encodeURIComponent(mensagem)}`;
    window.open(url, '_blank');
  }
}