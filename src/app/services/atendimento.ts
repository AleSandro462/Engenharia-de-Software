import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface ConsultaPendente {
  id: number;
  data: string;
  hora_inicio: string;
  tipo: string;
  status: string;
  animal_id: number;
  tutor_id: number;
  veterinario_id: number;
  duracao_min?: number;
  observacoes?: string | null;
  animal_nome?: string;
  tutor_nome?: string;
  veterinario_nome?: string | null;
  animal_especie?: string | null;
  animal_raca?: string | null;
}

/** Resposta de GET /atendimentos/fila. Para o veterinário, só as consultas dele. */
export interface FilaAtendimento {
  veterinario: { id: number; nome: string; especialidade?: string | null } | null;
  somente_proprias: boolean;
  consultas: ConsultaPendente[];
}

export interface AtendimentoCreate {
  consulta_id: number;
  diagnostico: string;
  procedimentos?: string | null;
  observacoes?: string | null;
}

@Injectable({
  providedIn: 'root',
})
export class AtendimentoService {
  private http = inject(HttpClient);
  private apiUrl = 'http://127.0.0.1:8000'; // Ajuste se usar environment.apiUrl

  /** Consultas em aberto do usuário logado (o back-end aplica o filtro por veterinário). */
  carregarFila(todos = false): Observable<FilaAtendimento> {
    const filtro = todos ? '?todos=true' : '';
    return this.http.get<FilaAtendimento>(`${this.apiUrl}/atendimentos/fila${filtro}`);
  }

  confirmarAtendimento(dados: AtendimentoCreate): Observable<any> {
    return this.http.post(`${this.apiUrl}/atendimentos/`, dados);
  }
}