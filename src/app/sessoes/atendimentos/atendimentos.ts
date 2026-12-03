import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { forkJoin } from 'rxjs';
import { AtendimentoService, ConsultaPendente, FilaAtendimento } from '../../services/atendimento';
import { PrescricaoOut, PrescricaoService } from '../../services/prescricao';
import { AuthService } from '../../services/auth';

interface ItemPrescricaoRascunho {
  medicamento: string;
  dosagem: string;
  posologia: string;
  duracao: string;
  observacoes: string;
}

export type AbaFila = 'hoje' | 'atrasadas' | 'proximas';

export interface GrupoDia {
  data: string;
  titulo: string;
  consultas: ConsultaPendente[];
}

const ROTULO_STATUS: Record<string, string> = {
  aguardando: 'Aguardando',
  confirmada: 'Confirmada',
  em_atendimento: 'Em atendimento',
};

/** Data local no formato AAAA-MM-DD (o mesmo que a API devolve). */
function isoLocal(d: Date): string {
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mes}-${dia}`;
}

function deIso(iso: string): Date {
  return new Date(`${iso}T00:00:00`);
}

/** "quinta-feira, 3 de dezembro" -> "Quinta-feira, 3 de dezembro" */
function porExtenso(iso: string): string {
  const texto = deIso(iso).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
import { Icone } from '../../layout/icone/icone';

@Component({
  selector: 'app-atendimentos',
  imports: [FormsModule, DatePipe, NgTemplateOutlet, Icone],
  styleUrl: './atendimentos.css',
  templateUrl: './atendimentos.html',
})
export class Atendimentos implements OnInit {
  private service = inject(AtendimentoService);
  private prescricaoService = inject(PrescricaoService);
  authService = inject(AuthService);

  consultas = signal<ConsultaPendente[]>([]);
  consultaSelecionada = signal<ConsultaPendente | null>(null);
  fila = signal<FilaAtendimento | null>(null);
  /** Veterinário: ver só as próprias consultas ou as de todos os colegas. */
  verTodos = signal(false);

  aba = signal<AbaFila>('hoje');
  busca = signal('');
  hoje = signal(isoLocal(new Date()));

  /** Veterinário logado sem cadastro de veterinário com o mesmo e-mail. */
  semVinculo = computed(() => {
    const f = this.fila();
    return !!f && f.somente_proprias && f.veterinario === null;
  });

  private filtradas = computed(() => {
    const termo = this.busca().trim().toLowerCase();
    if (!termo) return this.consultas();
    return this.consultas().filter((c) =>
      [c.animal_nome, c.tutor_nome, c.tipo, c.veterinario_nome]
        .some((v) => v?.toLowerCase().includes(termo))
    );
  });

  doDia = computed(() => this.filtradas().filter((c) => c.data === this.hoje()));
  atrasadas = computed(() => this.filtradas().filter((c) => c.data < this.hoje()));
  proximas = computed(() => this.filtradas().filter((c) => c.data > this.hoje()));

  /** Próximas consultas agrupadas por dia. */
  proximasPorDia = computed<GrupoDia[]>(() => {
    const grupos = new Map<string, ConsultaPendente[]>();
    for (const c of this.proximas()) {
      grupos.set(c.data, [...(grupos.get(c.data) ?? []), c]);
    }
    return [...grupos.entries()].map(([data, consultas]) => ({
      data,
      titulo: this.tituloDoDia(data),
      consultas,
    }));
  });

  /** Primeiro paciente de hoje que ainda não foi atendido. */
  proximoPaciente = computed(() => {
    const doDia = this.doDia();
    return (this.authService.ehVeterinario() ? doDia.find((c) => this.ehMinha(c)) : doDia[0]) ?? null;
  });

  dataPorExtenso = computed(() =>
    porExtenso(this.hoje())
  );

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
    this.hoje.set(isoLocal(new Date()));
    this.service.carregarFila(this.verTodos()).subscribe({
      next: (fila) => {
        this.fila.set(fila);
        this.consultas.set(fila.consultas);
        this.carregando.set(false);
        if (!this.abaEscolhida) this.aba.set(this.abaInicial());
      },
      error: () => {
        this.erro.set('Não foi possível carregar as consultas aguardando atendimento.');
        this.carregando.set(false);
      },
    });
  }

  private abaEscolhida = false;

  escolherAba(aba: AbaFila) {
    this.abaEscolhida = true;
    this.aba.set(aba);
  }

  /** Abre em "Hoje"; se o dia estiver vazio, mostra o que houver pendente. */
  private abaInicial(): AbaFila {
    if (this.doDia().length) return 'hoje';
    if (this.atrasadas().length) return 'atrasadas';
    return this.proximas().length ? 'proximas' : 'hoje';
  }

  /** O veterinário só registra atendimento a partir do dia da consulta. */
  podeAtender(c: ConsultaPendente): boolean {
    return this.authService.ehVeterinario() && this.ehMinha(c) && c.data <= this.hoje();
  }

  /** Consulta agendada para o veterinário logado. */
  ehMinha(c: ConsultaPendente): boolean {
    const vet = this.fila()?.veterinario;
    return !!vet && c.veterinario_id === vet.id;
  }

  mudarEscopo(todos: boolean) {
    if (this.verTodos() === todos) return;
    this.verTodos.set(todos);
    this.carregarFila();
  }

  rotuloStatus(status: string): string {
    return ROTULO_STATUS[status] ?? status;
  }

  descricaoAnimal(c: ConsultaPendente): string {
    return [c.animal_especie, c.animal_raca].filter(Boolean).join(' · ');
  }

  diasDeAtraso(c: ConsultaPendente): string {
    const dias = Math.round((deIso(this.hoje()).getTime() - deIso(c.data).getTime()) / 86_400_000);
    return dias === 1 ? 'desde ontem' : `há ${dias} dias`;
  }

  private tituloDoDia(iso: string): string {
    const amanha = new Date(deIso(this.hoje()));
    amanha.setDate(amanha.getDate() + 1);
    const texto = porExtenso(iso);
    return iso === isoLocal(amanha) ? `Amanhã · ${texto.charAt(0).toLowerCase()}${texto.slice(1)}` : texto;
  }

  iniciarAtendimento(consulta: ConsultaPendente) {
    if (!this.authService.ehVeterinario()) {
      this.erro.set('Apenas veterinários podem realizar atendimentos e emitir prescrições.');
      return;
    }
    if (!this.podeAtender(consulta)) {
      this.erro.set(
        this.ehMinha(consulta)
          ? 'O atendimento só pode ser registrado a partir do dia da consulta.'
          : 'Esta consulta está agendada para outro veterinário.'
      );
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
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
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