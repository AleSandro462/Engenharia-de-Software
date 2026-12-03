import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import {
  AnimalOpcaoOut,
  ConsultaAgendadaPendenteOut,
  NotificacaoOut,
  NotificacaoService,
} from '../../services/notificacao';
import { Icone } from '../../layout/icone/icone';

@Component({
  selector: 'app-notificacoes',
  imports: [FormsModule, DatePipe, Icone],
  styleUrl: './notificacoes.css',
  templateUrl: './notificacoes.html',
})
export class Notificacoes implements OnInit {
  private service = inject(NotificacaoService);

  consultasAgendadas = signal<ConsultaAgendadaPendenteOut[]>([]);
  vacinacoes = signal<NotificacaoOut[]>([]);
  animais = signal<AnimalOpcaoOut[]>([]);

  carregando = signal(false);
  salvando = signal(false);
  erro = signal('');
  sucesso = signal('');

  // Campos simplificados do formulário de vacinação
  animalId: number | null = null;
  vacina = '';
  dataPrevista = '';
  observacoesVacina = '';

  ngOnInit() {
    this.carregarDados();
  }

  carregarDados() {
    this.carregando.set(true);
    this.erro.set('');

    this.service.obterPainel().subscribe({
      next: (painel) => {
        this.consultasAgendadas.set(painel.consultas_agendadas);
        this.vacinacoes.set(painel.vacinacoes);
        this.carregando.set(false);
      },
      error: () => {
        this.erro.set('Não foi possível carregar o painel de notificações.');
        this.carregando.set(false);
      },
    });

    this.service.listarAnimaisOpcoes().subscribe({
      next: (lista) => this.animais.set(lista),
      error: () => {},
    });
  }

  abrirZapConsulta(consulta: ConsultaAgendadaPendenteOut) {
    this.service.abrirWhatsApp(consulta.tutor_telefone, consulta.mensagem_whatsapp);
  }

  alternarAvisadoConsulta(consulta: ConsultaAgendadaPendenteOut, avisado: boolean) {
    this.erro.set('');
    this.service.alternarAvisadoConsulta(consulta.consulta_id, avisado).subscribe({
      next: () => this.carregarDados(),
      error: () => this.erro.set('Erro ao atualizar status da consulta.'),
    });
  }

  registrarVacinacao() {
    this.erro.set('');
    this.sucesso.set('');

    if (!this.animalId) {
      this.erro.set('Selecione o paciente (animal).');
      return;
    }
    if (!this.vacina.trim()) {
      this.erro.set('Informe o nome da vacina prevista.');
      return;
    }
    if (!this.dataPrevista) {
      this.erro.set('Informe a data prevista para vacinação.');
      return;
    }

    this.salvando.set(true);

    this.service
      .criarLembreteVacinacao({
        animal_id: Number(this.animalId),
        vacina: this.vacina.trim(),
        data_prevista: this.dataPrevista,
        observacoes: this.observacoesVacina.trim() || null,
      })
      .subscribe({
        next: (criada) => {
          this.salvando.set(false);
          this.sucesso.set(`Lembrete de vacina adicionado para ${criada.tutor_nome}.`);
          this.animalId = null;
          this.vacina = '';
          this.dataPrevista = '';
          this.observacoesVacina = '';
          this.carregarDados();
        },
        error: (err) => {
          this.salvando.set(false);
          const detail = err?.error?.detail;
          this.erro.set(
            typeof detail === 'string' ? detail : 'Erro ao registrar lembrete de vacinação.'
          );
        },
      });
  }

  abrirZapVacinacao(v: NotificacaoOut) {
    this.service.abrirWhatsApp(v.tutor_telefone, v.mensagem);
  }

  alternarAvisadoVacinacao(v: NotificacaoOut, avisado: boolean) {
    this.erro.set('');
    this.service.alternarAvisadoVacinacao(v.id, avisado).subscribe({
      next: () => this.carregarDados(),
      error: () => this.erro.set('Erro ao atualizar status da vacinação.'),
    });
  }

  excluirVacinacao(v: NotificacaoOut) {
    this.service.remover(v.id).subscribe({
      next: () => {
        this.sucesso.set('Lembrete removido.');
        this.carregarDados();
      },
      error: () => this.erro.set('Erro ao remover lembrete.'),
    });
  }
}