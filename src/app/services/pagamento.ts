import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface PagamentoPayload {
  consulta_id: number;
  valor: number;
  forma_pagamento: string;
  status: 'pago' | 'pendente';
  observacoes?: string | null;
}

export interface PagamentoOut {
  id: number;
  consulta_id: number;
  valor: number;
  forma_pagamento: string;
  status: 'pago' | 'pendente';
  observacoes?: string | null;
  registrado_em: string;
  animal_nome: string;
  tutor_nome: string;
  veterinario_nome: string;
  tipo_atendimento: string;
  data_consulta: string;
}

export interface ConsultaResumo {
  id: number;
  data: string;
  hora_inicio: string;
  tipo: string;
  status: string;
  animal_nome: string;
  tutor_nome: string;
}

export interface ResumoFormaPagamento {
  forma_pagamento: string;
  quantidade: number;
  total: number;
  percentual: number;
}

export interface EvolucaoDiariaItem {
  data: string;
  valor_recebido: number;
  qtd_atendimentos: number;
}

export interface DashboardFinanceiroOut {
  inicio: string | null;
  fim: string | null;
  total_recebido: number;
  total_pendente: number;
  qtd_pagamentos_pagos: number;
  qtd_pagamentos_pendentes: number;
  qtd_atendimentos_realizados: number;
  qtd_consultas_periodo: number;
  qtd_consultas_aguardando: number;
  ticket_medio: number;
  por_forma_pagamento: ResumoFormaPagamento[];
  evolucao_diaria: EvolucaoDiariaItem[];
  ultimos_pagamentos: PagamentoOut[];
}

@Injectable({
  providedIn: 'root',
})
export class PagamentoService {
  private http = inject(HttpClient);
  private apiUrl = 'http://localhost:8000/pagamentos';
  private consultasUrl = 'http://localhost:8000/consultas';

  listar(): Observable<PagamentoOut[]> {
    return this.http.get<PagamentoOut[]>(`${this.apiUrl}/`);
  }

  listarConsultas(): Observable<ConsultaResumo[]> {
    return this.http.get<ConsultaResumo[]>(`${this.consultasUrl}/`);
  }

  registrar(dados: PagamentoPayload): Observable<PagamentoOut> {
    return this.http.post<PagamentoOut>(`${this.apiUrl}/`, dados);
  }

  quitar(id: number): Observable<PagamentoOut> {
    return this.http.patch<PagamentoOut>(`${this.apiUrl}/${id}/quitar`, {});
  }

  obterDashboard(inicio?: string, fim?: string): Observable<DashboardFinanceiroOut> {
    const params: string[] = [];
    if (inicio) params.push(`inicio=${inicio}`);
    if (fim) params.push(`fim=${fim}`);
    const query = params.length > 0 ? `?${params.join('&')}` : '';
    return this.http.get<DashboardFinanceiroOut>(`${this.apiUrl}/dashboard${query}`);
  }

  remover(id: number): Observable<{ mensagem: string }> {
    return this.http.delete<{ mensagem: string }>(`${this.apiUrl}/${id}`);
  }

  imprimirRecibo(p: PagamentoOut) {
    const dataPgto = new Date(p.registrado_em).toLocaleString('pt-BR');
    const valorFmt = p.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

    const janela = window.open('', '_blank', 'width=720,height=560');
    if (!janela) return;

    janela.document.write(`
      <!DOCTYPE html>
      <html lang="pt-BR">
      <head>
        <meta charset="UTF-8" />
        <title>Comprovante de Pagamento #${p.id} - VetCare</title>
        <style>
          body { font-family: Arial, sans-serif; color: #1f2937; padding: 32px; max-width: 640px; margin: auto; }
          .topo { border-bottom: 2px solid #0f766e; padding-bottom: 12px; margin-bottom: 20px; display: flex; justify-content: space-between; }
          .topo h1 { margin: 0; color: #0f766e; font-size: 20px; }
          .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 14px; line-height: 1.7; font-size: 14px; }
          .total { margin-top: 18px; padding: 14px; background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 6px; font-size: 18px; font-weight: bold; color: #065f46; display: flex; justify-content: space-between; }
        </style>
      </head>
      <body>
        <div class="topo">
          <div>
            <h1>VetCare — Comprovante de Pagamento</h1>
            <small>Recibo #PAG-${p.id} • Consulta #${p.consulta_id}</small>
          </div>
          <div><strong>Data:</strong> ${dataPgto}</div>
        </div>
        <div class="box">
          <div><strong>Tutor:</strong> ${p.tutor_nome}</div>
          <div><strong>Paciente:</strong> ${p.animal_nome}</div>
          <div><strong>Procedimento / Consulta:</strong> ${p.tipo_atendimento}</div>
          <div><strong>Veterinário(a):</strong> Dr(a). ${p.veterinario_nome}</div>
          <div><strong>Forma de Pagamento:</strong> ${p.forma_pagamento}</div>
          <div><strong>Situação:</strong> ${p.status.toUpperCase()}</div>
          ${p.observacoes ? `<div><strong>Observações:</strong> ${p.observacoes}</div>` : ''}
        </div>
        <div class="total">
          <span>TOTAL LIQUIDADO</span>
          <span>${valorFmt}</span>
        </div>
        <script>window.onload = () => window.print();</script>
      </body>
      </html>
    `);
    janela.document.close();
  }
}