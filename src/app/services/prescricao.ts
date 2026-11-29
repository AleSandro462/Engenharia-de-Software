import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface PrescricaoPayload {
  atendimento_id: number;
  medicamento: string;
  dosagem: string;
  posologia: string;
  duracao?: string | null;
  observacoes?: string | null;
}

export interface PrescricaoOut {
  id: number;
  atendimento_id: number;
  medicamento: string;
  dosagem: string;
  posologia: string;
  duracao?: string | null;
  observacoes?: string | null;
  emitida_em: string;
  animal_nome: string;
  tutor_nome: string;
  veterinario_nome: string;
  veterinario_crmv: string;
  diagnostico: string;
}

@Injectable({
  providedIn: 'root',
})
export class PrescricaoService {
  private http = inject(HttpClient);
  private apiUrl = 'http://localhost:8000/prescricoes';

  emitir(dados: PrescricaoPayload): Observable<PrescricaoOut> {
    return this.http.post<PrescricaoOut>(`${this.apiUrl}/`, dados);
  }

  listarPorAtendimento(atendimentoId: number): Observable<PrescricaoOut[]> {
    return this.http.get<PrescricaoOut[]>(`${this.apiUrl}/?atendimento_id=${atendimentoId}`);
  }

  listarPorAnimal(animalId: number): Observable<PrescricaoOut[]> {
    return this.http.get<PrescricaoOut[]>(`${this.apiUrl}/?animal_id=${animalId}`);
  }

  excluir(id: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${id}`);
  }

  imprimirReceita(prescricoes: PrescricaoOut[]) {
    if (!prescricoes || prescricoes.length === 0) return;

    const ref = prescricoes[0];
    const dataFormatada = new Date(ref.emitida_em).toLocaleDateString('pt-BR');

    const itensHtml = prescricoes
      .map(
        (p, i) => `
        <div class="item">
          <strong>${i + 1}. ${p.medicamento} — ${p.dosagem}</strong>
          <p><strong>Posologia:</strong> ${p.posologia}</p>
          ${p.duracao ? `<p><strong>Duração:</strong> ${p.duracao}</p>` : ''}
          ${p.observacoes ? `<p><strong>Observações:</strong> ${p.observacoes}</p>` : ''}
        </div>
      `
      )
      .join('');

    const janela = window.open('', '_blank', 'width=800,height=650');
    if (!janela) return;

    janela.document.write(`
      <!DOCTYPE html>
      <html lang="pt-BR">
      <head>
        <meta charset="UTF-8" />
        <title>Receituário Veterinário - VetCare</title>
        <style>
          body { font-family: Arial, sans-serif; color: #1f2937; padding: 32px; max-width: 720px; margin: auto; }
          .cabecalho { border-bottom: 2px solid #0f766e; padding-bottom: 12px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center; }
          .cabecalho h1 { margin: 0; color: #0f766e; font-size: 22px; }
          .dados-paciente { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 12px 16px; margin-bottom: 20px; font-size: 14px; line-height: 1.6; }
          h2 { font-size: 16px; color: #0f766e; border-bottom: 1px solid #cbd5e1; padding-bottom: 6px; }
          .item { border-bottom: 1px dashed #cbd5e1; padding: 12px 0; font-size: 14px; }
          .item p { margin: 4px 0 0 16px; }
          .rodape { margin-top: 48px; text-align: center; font-size: 13px; }
          .linha-assinatura { width: 280px; border-top: 1px solid #334155; margin: 0 auto 6px auto; }
        </style>
      </head>
      <body>
        <div class="cabecalho">
          <div>
            <h1>VetCare — Receituário Veterinário</h1>
            <small>Atendimento #${ref.atendimento_id}</small>
          </div>
          <div><strong>Data:</strong> ${dataFormatada}</div>
        </div>

        <div class="dados-paciente">
          <div><strong>Paciente:</strong> ${ref.animal_nome} &nbsp;|&nbsp; <strong>Tutor:</strong> ${ref.tutor_nome}</div>
          <div><strong>Diagnóstico:</strong> ${ref.diagnostico}</div>
          <div><strong>Veterinário(a):</strong> Dr(a). ${ref.veterinario_nome} (CRMV: ${ref.veterinario_crmv})</div>
        </div>

        <h2>Prescrição Médica</h2>
        ${itensHtml}

        <div class="rodape">
          <div class="linha-assinatura"></div>
          <strong>Dr(a). ${ref.veterinario_nome}</strong><br />
          CRMV: ${ref.veterinario_crmv}
        </div>
        <script>window.onload = () => window.print();</script>
      </body>
      </html>
    `);
    janela.document.close();
  }
}