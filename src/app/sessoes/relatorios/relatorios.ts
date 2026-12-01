import { Component, OnInit, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RelatorioGerencial, RelatorioService } from '../../services/relatorio';

@Component({
  imports: [FormsModule, CurrencyPipe, DatePipe],
  selector: 'app-relatorios',
  styleUrl: './relatorios.css',
  templateUrl: './relatorios.html',
})
export class Relatorios implements OnInit {
  private service = inject(RelatorioService);

  relatorio = signal<RelatorioGerencial | null>(null);
  carregando = signal(false);
  erro = signal('');

  inicio = '';
  fim = '';

  readonly rotulosStatus: Record<string, string> = {
    aguardando: 'Aguardando',
    confirmada: 'Confirmada',
    em_atendimento: 'Em atendimento',
    concluida: 'Concluída',
    cancelada: 'Cancelada',
  };

  ngOnInit() {
    this.gerar();
  }

  gerar() {
    if (this.inicio && this.fim && this.inicio > this.fim) {
      this.erro.set('A data inicial não pode ser maior que a data final.');
      return;
    }
    this.erro.set('');
    this.carregando.set(true);
    this.service.gerencial(this.inicio, this.fim).subscribe({
      next: (dados) => {
        this.relatorio.set(dados);
        this.carregando.set(false);
      },
      error: (err) => {
        const detalhe = err?.error?.detail;
        this.erro.set(typeof detalhe === 'string' ? detalhe : 'Não foi possível gerar o relatório.');
        this.carregando.set(false);
      },
    });
  }

  limpar() {
    this.inicio = '';
    this.fim = '';
    this.gerar();
  }

  statusRotulo(status: string): string {
    return this.rotulosStatus[status] ?? status;
  }

  /** Baixa tudo em um único CSV (separador ";" e BOM, para o Excel em pt-BR abrir certo). */
  exportarCsv() {
    const r = this.relatorio();
    if (!r) return;

    const linhas: (string | number)[][] = [
      ['RELATÓRIO GERENCIAL - VETCARE'],
      ['Período', this.periodo(r)],
      ['Gerado em', new Date(r.gerado_em).toLocaleString('pt-BR')],
      [],
      ['RESUMO'],
      ['Atendimentos realizados', r.total_atendimentos],
      ['Consultas no período', r.total_consultas],
      ['Animais cadastrados', r.total_animais],
      ['Vacinas aplicadas', r.total_vacinas_aplicadas],
      ['Total recebido (R$)', r.financeiro.total_recebido.toFixed(2)],
      ['Total pendente (R$)', r.financeiro.total_pendente.toFixed(2)],
      ['Ticket médio (R$)', r.financeiro.ticket_medio.toFixed(2)],
      [],
      ['ATENDIMENTOS'],
      ['Data', 'Animal', 'Tutor', 'Veterinário', 'Tipo', 'Diagnóstico'],
      ...r.atendimentos.map((a) => [
        new Date(a.registrado_em).toLocaleString('pt-BR'),
        a.animal_nome,
        a.tutor_nome,
        a.veterinario_nome,
        a.tipo,
        a.diagnostico,
      ]),
      [],
      ['CONSULTAS'],
      ['Data', 'Animal', 'Tutor', 'Veterinário', 'Tipo', 'Status'],
      ...r.consultas.map((c) => [
        new Date(`${c.data}T00:00:00`).toLocaleDateString('pt-BR'),
        c.animal_nome,
        c.tutor_nome,
        c.veterinario_nome,
        c.tipo,
        this.statusRotulo(c.status),
      ]),
      [],
      ['ANIMAIS CADASTRADOS'],
      ['Nome', 'Espécie', 'Raça', 'Tutor'],
      ...r.animais.map((a) => [a.nome, a.especie, a.raca ?? '', a.tutor_nome]),
    ];

    const csv = linhas.map((l) => l.map((c) => this.celulaCsv(c)).join(';')).join('\r\n');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `relatorio-gerencial-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  private periodo(r: RelatorioGerencial): string {
    const f = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('pt-BR');
    if (r.inicio && r.fim) return `${f(r.inicio)} a ${f(r.fim)}`;
    if (r.inicio) return `a partir de ${f(r.inicio)}`;
    if (r.fim) return `até ${f(r.fim)}`;
    return 'Todo o período';
  }

  private celulaCsv(valor: string | number): string {
    const texto = String(valor);
    // Aspas em volta e duplicadas por dentro; o apóstrofo evita que o Excel
    // execute como fórmula um texto que começa com =, +, - ou @
    const seguro = /^[=+\-@]/.test(texto) ? `'${texto}` : texto;
    return `"${seguro.replace(/"/g, '""')}"`;
  }
}
