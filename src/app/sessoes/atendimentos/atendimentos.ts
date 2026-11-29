import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { forkJoin } from 'rxjs';
import { AtendimentoService, ConsultaPendente } from '../../services/atendimento';
import { PrescricaoOut, PrescricaoService } from '../../services/prescricao';
import { AuthService } from '../../services/auth';

interface ItemPrescricaoRascunho {
  medicamento: string;
  dosagem: string;
  posologia: string;
  duracao: string;
  observacoes: string;
}

@Component({
  selector: 'app-atendimentos',
  imports: [FormsModule, DatePipe],
  styleUrl: './atendimentos.css',
  templateUrl: './atendimentos.html',
})
export class Atendimentos implements OnInit {
  private service = inject(AtendimentoService);
  private prescricaoService = inject(PrescricaoService);
  authService = inject(AuthService);

  consultas = signal<ConsultaPendente[]>([]);
  consultaSelecionada = signal<ConsultaPendente | null>(null);

  carregando = signal(false);
  salvando = signal(false);
  erro = signal('');
  sucesso = signal('');


  diagnostico = '';
  procedimentos = '';
  observacoes = '';

  medMedicamento = '';
  medDosagem = '';
  medPosologia = '';
  medDuracao = '';
  medObservacoes = '';
  itensPrescricao = signal<ItemPrescricaoRascunho[]>([]);
  ultimaReceitaEmitida = signal<PrescricaoOut[]>([]);

  ngOnInit() {
    this.carregarFila();
  }

  carregarFila() {
    this.carregando.set(true);
    this.erro.set('');
    this.service.listarConsultasAguardando().subscribe({
      next: (lista) => {
        this.consultas.set(lista);
        this.carregando.set(false);
      },
      error: () => {
        this.erro.set('Não foi possível carregar as consultas aguardando atendimento.');
        this.carregando.set(false);
      },
    });
  }

  iniciarAtendimento(consulta: ConsultaPendente) {
    if (!this.authService.ehVeterinario()) {
      this.erro.set('Apenas veterinários podem realizar atendimentos e emitir prescrições.');
      return;
    }

    this.consultaSelecionada.set(consulta);
    this.diagnostico = '';
    this.procedimentos = '';
    this.observacoes = '';
    this.limparCamposMedicamento();
    this.itensPrescricao.set([]);
    this.ultimaReceitaEmitida.set([]);
    this.erro.set('');
    this.sucesso.set('');
  }

  cancelarSelecao() {
    this.consultaSelecionada.set(null);
  }

  private limparCamposMedicamento() {
    this.medMedicamento = '';
    this.medDosagem = '';
    this.medPosologia = '';
    this.medDuracao = '';
    this.medObservacoes = '';
  }

  adicionarMedicamento() {
    if (!this.medMedicamento.trim() || !this.medDosagem.trim() || !this.medPosologia.trim()) {
      this.erro.set('Preencha Medicamento, Dosagem e Posologia para adicionar à receita.');
      return;
    }

    this.erro.set('');
    this.itensPrescricao.update((lista) => [
      ...lista,
      {
        medicamento: this.medMedicamento.trim(),
        dosagem: this.medDosagem.trim(),
        posologia: this.medPosologia.trim(),
        duracao: this.medDuracao.trim(),
        observacoes: this.medObservacoes.trim(),
      },
    ]);
    this.limparCamposMedicamento();
  }

  removerMedicamento(index: number) {
    this.itensPrescricao.update((lista) => lista.filter((_, i) => i !== index));
  }

  imprimirUltimaReceita() {
    this.prescricaoService.imprimirReceita(this.ultimaReceitaEmitida());
  }

  confirmarRealizacao() {
    const consulta = this.consultaSelecionada();
    if (!consulta) return;

    if (!this.diagnostico.trim()) {
      this.erro.set('O diagnóstico é obrigatório para confirmar o atendimento.');
      return;
    }

    
    const listaFinal = [...this.itensPrescricao()];
    if (this.medMedicamento.trim() && this.medDosagem.trim() && this.medPosologia.trim()) {
      listaFinal.push({
        medicamento: this.medMedicamento.trim(),
        dosagem: this.medDosagem.trim(),
        posologia: this.medPosologia.trim(),
        duracao: this.medDuracao.trim(),
        observacoes: this.medObservacoes.trim(),
      });
    }

    this.salvando.set(true);
    this.erro.set('');

    this.service
      .confirmarAtendimento({
        consulta_id: consulta.id,
        diagnostico: this.diagnostico.trim(),
        procedimentos: this.procedimentos.trim() || null,
        observacoes: this.observacoes.trim() || null,
      })
      .subscribe({
        next: (atendimentoCriado: any) => {
          if (listaFinal.length > 0 && atendimentoCriado?.id) {
            const requisicoes = listaFinal.map((item) =>
              this.prescricaoService.emitir({
                atendimento_id: atendimentoCriado.id,
                medicamento: item.medicamento,
                dosagem: item.dosagem,
                posologia: item.posologia,
                duracao: item.duracao || null,
                observacoes: item.observacoes || null,
              })
            );

            forkJoin(requisicoes).subscribe({
              next: (prescricoesSalvas) => {
                this.ultimaReceitaEmitida.set(prescricoesSalvas);
                this.salvando.set(false);
                this.sucesso.set(
                  `Atendimento #${atendimentoCriado.id} e ${prescricoesSalvas.length} prescrição(ões) salvos no prontuário!`
                );
                this.consultaSelecionada.set(null);
                this.carregarFila();
              },
              error: () => {
                this.salvando.set(false);
                this.sucesso.set(`Atendimento da consulta #${consulta.id} salvo, mas houve erro ao emitir a prescrição.`);
                this.consultaSelecionada.set(null);
                this.carregarFila();
              },
            });
          } else {
            this.salvando.set(false);
            this.sucesso.set(`Atendimento da consulta #${consulta.id} confirmado e salvo no prontuário!`);
            this.consultaSelecionada.set(null);
            this.carregarFila();
          }
        },
        error: (err) => {
          this.salvando.set(false);
          this.erro.set(err?.error?.detail || 'Erro ao registrar o atendimento.');
        },
      });
  }
}