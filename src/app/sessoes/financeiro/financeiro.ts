import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CurrencyPipe, DatePipe } from '@angular/common';
import {
  ConsultaResumo,
  PagamentoOut,
  PagamentoService,
} from '../../services/pagamento';
import { Icone } from '../../layout/icone/icone';

@Component({
  selector: 'app-financeiro',
  imports: [FormsModule, CurrencyPipe, DatePipe, Icone],
  styleUrl: './financeiro.css',
  templateUrl: './financeiro.html',
})
export class Financeiro implements OnInit {
  private service = inject(PagamentoService);

  readonly formasPagamento = ['Pix', 'Cartão de Crédito', 'Cartão de Débito', 'Dinheiro'] as const;

  pagamentos = signal<PagamentoOut[]>([]);
  todasConsultas = signal<ConsultaResumo[]>([]);

  carregando = signal(false);
  salvando = signal(false);
  erro = signal('');
  sucesso = signal('');

  filtroStatus = signal<'todos' | 'pago' | 'pendente'>('todos');

  // Exibe no select apenas consultas não canceladas e que ainda não possuem pagamento
  consultasDisponiveis = computed(() => {
    const idsPagos = new Set(this.pagamentos().map((p) => p.consulta_id));
    return this.todasConsultas().filter(
      (c) => c.status !== 'cancelada' && !idsPagos.has(c.id)
    );
  });

  pagamentosFiltrados = computed(() => {
    const filtro = this.filtroStatus();
    if (filtro === 'todos') return this.pagamentos();
    return this.pagamentos().filter((p) => p.status === filtro);
  });

  // Campos do formulário
  consultaId: number | null = null;
  valor: number | null = null;
  formaPagamento: string = this.formasPagamento[0];
  statusPagamento: 'pago' | 'pendente' = 'pago';
  observacoes = '';

  ngOnInit() {
    this.carregarDados();
  }

  carregarDados() {
    this.carregando.set(true);
    this.erro.set('');

    this.service.listar().subscribe({
      next: (lista) => {
        this.pagamentos.set(lista);
        this.carregando.set(false);
      },
      error: () => {
        this.erro.set('Não foi possível carregar os registros financeiros.');
        this.carregando.set(false);
      },
    });

    this.service.listarConsultas().subscribe({
      next: (consultas) => this.todasConsultas.set(consultas),
      error: () => {},
    });
  }

  registrarPagamento() {
    this.erro.set('');
    this.sucesso.set('');

    if (!this.consultaId) {
      this.erro.set('Selecione a consulta ou procedimento realizado.');
      return;
    }
    if (!this.valor || this.valor <= 0) {
      this.erro.set('Informe um valor válido maior que R$ 0,00.');
      return;
    }

    this.salvando.set(true);

    this.service
      .registrar({
        consulta_id: Number(this.consultaId),
        valor: Number(this.valor),
        forma_pagamento: this.formaPagamento,
        status: this.statusPagamento,
        observacoes: this.observacoes.trim() || null,
      })
      .subscribe({
        next: (criado) => {
          this.salvando.set(false);
          this.sucesso.set(`Pagamento #${criado.id} registrado com sucesso!`);
          this.consultaId = null;
          this.valor = null;
          this.formaPagamento = this.formasPagamento[0];
          this.statusPagamento = 'pago';
          this.observacoes = '';
          this.carregarDados();
        },
        error: (err) => {
          this.salvando.set(false);
          const detail = err?.error?.detail;
          this.erro.set(
            typeof detail === 'string' ? detail : 'Erro ao registrar pagamento.'
          );
        },
      });
  }

  quitar(pagamento: PagamentoOut) {
    this.erro.set('');
    this.sucesso.set('');
    this.service.quitar(pagamento.id).subscribe({
      next: () => {
        this.sucesso.set(`Pagamento #${pagamento.id} marcado como pago!`);
        this.carregarDados();
      },
      error: (err) => {
        this.erro.set(err?.error?.detail || 'Erro ao confirmar pagamento.');
      },
    });
  }

  excluir(pagamento: PagamentoOut) {
    this.erro.set('');
    this.sucesso.set('');
    this.service.remover(pagamento.id).subscribe({
      next: () => {
        this.sucesso.set(`Pagamento #${pagamento.id} removido.`);
        this.carregarDados();
      },
      error: (err) => {
        this.erro.set(err?.error?.detail || 'Erro ao remover pagamento.');
      },
    });
  }

  imprimirRecibo(pagamento: PagamentoOut) {
    this.service.imprimirRecibo(pagamento);
  }
}