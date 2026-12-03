import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Icone } from '../../layout/icone/icone';
import {
  DashboardFinanceiroOut,
  PagamentoService,
} from '../../services/pagamento';

@Component({
  imports: [CommonModule, FormsModule, RouterLink, Icone],
  selector: 'app-dashboard',
  styleUrl: './dashboard.css',
  templateUrl: './dashboard.html',
})
export class Dashboard implements OnInit {
  private pagamentoService = inject(PagamentoService);

  dadosFinanceiros = signal<DashboardFinanceiroOut | null>(null);
  carregandoFinanceiro = signal(false);
  erroFinanceiro = signal('');
  atalhoAtivo = signal<'hoje' | 'mes' | 'tudo' | 'personalizado'>('mes');

  dataInicio = '';
  dataFim = '';

  private readonly coresFormas: Record<string, string> = {
    Pix: '#0f766e',
    'Cartão de Crédito': '#2563eb',
    'Cartão de Débito': '#10b981',
    Dinheiro: '#f59e0b',
  };

  percentualConclusaoPeriodo = computed(() => {
    const d = this.dadosFinanceiros();
    if (!d || d.qtd_consultas_periodo === 0) return 0;
    const perc = Math.round((d.qtd_atendimentos_realizados / d.qtd_consultas_periodo) * 100);
    return Math.min(perc, 100);
  });

  // Dados calculados para o Gráfico 1 (Colunas de Evolução Diária)
  barrasEvolucao = computed(() => {
    const lista = this.dadosFinanceiros()?.evolucao_diaria ?? [];
    if (lista.length === 0) return [];
    const maxValor = Math.max(...lista.map((i) => i.valor_recebido), 1);
    return lista.map((item) => ({
      ...item,
      alturaPercentual: item.valor_recebido > 0
        ? Math.max(Math.round((item.valor_recebido / maxValor) * 100), 10)
        : 4,
    }));
  });

  // Segmentos SVG calculados para o Gráfico 2 (Rosca por Forma de Pagamento)
  segmentosRosca = computed(() => {
    const formas = this.dadosFinanceiros()?.por_forma_pagamento ?? [];
    const raio = 52;
    const circunferencia = 2 * Math.PI * raio;
    let offsetAcumulado = 0;

    return formas.map((f) => {
      const tamanho = (f.percentual / 100) * circunferencia;
      const segmento = {
        ...f,
        cor: this.coresFormas[f.forma_pagamento] || '#64748b',
        dashArray: `${tamanho} ${circunferencia}`,
        dashOffset: -offsetAcumulado,
      };
      offsetAcumulado += tamanho;
      return segmento;
    });
  });

  ngOnInit() {
    this.aplicarEsteMes();
  }

  private formatarIso(data: Date): string {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const dia = String(data.getDate()).padStart(2, '0');
    return `${ano}-${mes}-${dia}`;
  }

  aplicarHoje() {
    const hoje = this.formatarIso(new Date());
    this.dataInicio = hoje;
    this.dataFim = hoje;
    this.atalhoAtivo.set('hoje');
    this.carregarDashboardFinanceiro();
  }

  aplicarEsteMes() {
    const agora = new Date();
    const primeiroDia = new Date(agora.getFullYear(), agora.getMonth(), 1);
    const ultimoDia = new Date(agora.getFullYear(), agora.getMonth() + 1, 0);
    this.dataInicio = this.formatarIso(primeiroDia);
    this.dataFim = this.formatarIso(ultimoDia);
    this.atalhoAtivo.set('mes');
    this.carregarDashboardFinanceiro();
  }

  aplicarTodoPeriodo() {
    this.dataInicio = '';
    this.dataFim = '';
    this.atalhoAtivo.set('tudo');
    this.carregarDashboardFinanceiro();
  }

  aoAlterarDataManual() {
    this.atalhoAtivo.set('personalizado');
    this.carregarDashboardFinanceiro();
  }

  carregarDashboardFinanceiro() {
    this.carregandoFinanceiro.set(true);
    this.erroFinanceiro.set('');

    this.pagamentoService
      .obterDashboard(this.dataInicio || undefined, this.dataFim || undefined)
      .subscribe({
        next: (res) => {
          this.dadosFinanceiros.set(res);
          this.carregandoFinanceiro.set(false);
        },
        error: (err) => {
          this.erroFinanceiro.set(
            err?.error?.detail || 'Não foi possível carregar os indicadores financeiros.'
          );
          this.carregandoFinanceiro.set(false);
        },
      });
  }
}