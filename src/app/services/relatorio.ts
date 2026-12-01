import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface ItemContagem {
  nome: string;
  quantidade: number;
}

export interface RelatorioGerencial {
  inicio: string | null;
  fim: string | null;
  gerado_em: string;
  total_atendimentos: number;
  atendimentos_por_veterinario: ItemContagem[];
  atendimentos: {
    id: number;
    registrado_em: string;
    animal_nome: string;
    tutor_nome: string;
    veterinario_nome: string;
    tipo: string;
    diagnostico: string;
  }[];
  total_animais: number;
  animais_por_especie: ItemContagem[];
  animais: { id: number; nome: string; especie: string; raca: string | null; tutor_nome: string }[];
  total_consultas: number;
  consultas_por_status: ItemContagem[];
  consultas: {
    id: number;
    data: string;
    animal_nome: string;
    tutor_nome: string;
    veterinario_nome: string;
    tipo: string;
    status: string;
  }[];
  total_vacinas_aplicadas: number;
  vacinas_por_tipo: ItemContagem[];
  financeiro: {
    total_recebido: number;
    total_pendente: number;
    qtd_pagos: number;
    qtd_pendentes: number;
    ticket_medio: number;
    por_forma_pagamento: ItemContagem[];
  };
}

@Injectable({ providedIn: 'root' })
export class RelatorioService {
  private http = inject(HttpClient);
  private apiUrl = 'http://localhost:8000/relatorios';

  gerencial(inicio?: string, fim?: string): Observable<RelatorioGerencial> {
    let params = new HttpParams();
    if (inicio) params = params.set('inicio', inicio);
    if (fim) params = params.set('fim', fim);
    return this.http.get<RelatorioGerencial>(`${this.apiUrl}/gerencial`, { params });
  }
}
