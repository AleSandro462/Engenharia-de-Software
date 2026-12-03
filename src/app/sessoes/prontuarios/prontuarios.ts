import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { ProntuarioService } from '../../services/prontuario';
import { AnimalBusca, ProntuarioOut } from './prontuarios.model';
import { PrescricaoOut, PrescricaoService } from '../../services/prescricao';
import { AuthService } from '../../services/auth';
import { Icone } from '../../layout/icone/icone';

@Component({
  selector: 'app-prontuarios',
  imports: [FormsModule, DatePipe, Icone],
  styleUrl: './prontuarios.css',
  templateUrl: './prontuarios.html',
})
export class Prontuarios implements OnInit {
  private service = inject(ProntuarioService);
  private prescricaoService = inject(PrescricaoService);
  authService = inject(AuthService);

  busca = '';
  animais = signal<AnimalBusca[]>([]);
  erro = signal('');

  animalAbertoId = signal<number | null>(null);
  prontuarioAtual = signal<ProntuarioOut | null>(null);
  carregandoProntuario = signal(false);

  // Prescrições do animal aberto (REQ 13)
  prescricoesAnimal = signal<PrescricaoOut[]>([]);
  atendimentoFormPrescricaoId = signal<number | null>(null);
  salvandoPrescricao = signal(false);

  novaPrescricao = {
    medicamento: '',
    dosagem: '',
    posologia: '',
    duracao: '',
    observacoes: '',
  };

  ngOnInit() {
    this.buscar();
  }

  buscar() {
    this.erro.set('');
    this.animalAbertoId.set(null);
    this.prontuarioAtual.set(null);
    this.prescricoesAnimal.set([]);
    this.service.buscarAnimais(this.busca).subscribe({
      next: (lista) => this.animais.set(lista),
      error: () => this.erro.set('Não foi possível buscar os animais.'),
    });
  }

  toggleProntuario(animalId: number) {
    if (this.animalAbertoId() === animalId) {
      this.animalAbertoId.set(null);
      this.atendimentoFormPrescricaoId.set(null);
      setTimeout(() => {
        if (this.animalAbertoId() === null) {
          this.prontuarioAtual.set(null);
          this.prescricoesAnimal.set([]);
        }
      }, 280);
      return;
    }

    this.erro.set('');
    this.animalAbertoId.set(animalId);
    this.atendimentoFormPrescricaoId.set(null);
    this.prontuarioAtual.set(null);
    this.prescricoesAnimal.set([]);
    this.carregandoProntuario.set(true);

    this.service.obterProntuario(animalId).subscribe({
      next: (dados) => {
        this.prontuarioAtual.set(dados);
        this.carregandoProntuario.set(false);
        this.carregarPrescricoesAnimal(animalId);
      },
      error: () => {
        this.erro.set('Não foi possível carregar o prontuário deste animal.');
        this.carregandoProntuario.set(false);
      },
    });
  }

  carregarPrescricoesAnimal(animalId: number) {
    this.prescricaoService.listarPorAnimal(animalId).subscribe({
      next: (lista) => this.prescricoesAnimal.set(lista),
      error: () => {},
    });
  }

  prescricoesDoAtendimento(atendimentoId: number): PrescricaoOut[] {
    return this.prescricoesAnimal().filter((p) => p.atendimento_id === atendimentoId);
  }

  abrirFormPrescricao(atendimentoId: number) {
    if (!this.authService.ehVeterinario()) {
      this.erro.set('Apenas veterinários podem emitir prescrições.');
      return;
    }

    this.atendimentoFormPrescricaoId.set(atendimentoId);
    this.novaPrescricao = {
      medicamento: '',
      dosagem: '',
      posologia: '',
      duracao: '',
      observacoes: '',
    };
  }

  fecharFormPrescricao() {
    this.atendimentoFormPrescricaoId.set(null);
  }

  salvarPrescricao(atendimentoId: number) {
    if (!this.authService.ehVeterinario()) {
      this.erro.set('Apenas veterinários podem emitir prescrições.');
      return;
    }

    if (
      !this.novaPrescricao.medicamento.trim() ||
      !this.novaPrescricao.dosagem.trim() ||
      !this.novaPrescricao.posologia.trim()
    ) {
      this.erro.set('Informe medicamento, dosagem e posologia para emitir a prescrição.');
      return;
    }

    this.erro.set('');
    this.salvandoPrescricao.set(true);

    this.prescricaoService
      .emitir({
        atendimento_id: atendimentoId,
        medicamento: this.novaPrescricao.medicamento.trim(),
        dosagem: this.novaPrescricao.dosagem.trim(),
        posologia: this.novaPrescricao.posologia.trim(),
        duracao: this.novaPrescricao.duracao.trim() || null,
        observacoes: this.novaPrescricao.observacoes.trim() || null,
      })
      .subscribe({
        next: () => {
          this.salvandoPrescricao.set(false);
          this.atendimentoFormPrescricaoId.set(null);
          const animalId = this.animalAbertoId();
          if (animalId !== null) {
            this.carregarPrescricoesAnimal(animalId);
          }
        },
        error: (err) => {
          this.salvandoPrescricao.set(false);
          this.erro.set(err?.error?.detail || 'Erro ao emitir prescrição.');
        },
      });
  }

  imprimirReceitaAtendimento(atendimentoId: number) {
    const lista = this.prescricoesDoAtendimento(atendimentoId);
    this.prescricaoService.imprimirReceita(lista);
  }
}