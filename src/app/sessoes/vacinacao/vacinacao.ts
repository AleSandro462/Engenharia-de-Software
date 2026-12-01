import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TutorService } from '../../services/tutor';
import { VacinaOut, VacinaService } from '../../services/vacina';

interface AnimalOpcao {
  id: number;
  rotulo: string;
}

type SituacaoDose = 'atrasada' | 'proxima' | 'em-dia' | 'sem-previsao';

@Component({
  selector: 'app-vacinacao',
  imports: [FormsModule, DatePipe],
  styleUrl: './vacinacao.css',
  templateUrl: './vacinacao.html',
})
export class Vacinacao implements OnInit {
  private vacinaService = inject(VacinaService);
  private tutorService = inject(TutorService);

  // Sugestões de vacinas comuns (o campo continua livre para outros tipos)
  readonly sugestoes = [
    'V8 / V10 (polivalente canina)',
    'V3 / V4 / V5 (polivalente felina)',
    'Antirrábica',
    'Gripe canina (tosse dos canis)',
    'Giárdia',
    'Leishmaniose',
    'Leucemia felina (FeLV)',
  ];

  vacinas = signal<VacinaOut[]>([]);
  animais = signal<AnimalOpcao[]>([]);
  carregando = signal(false);
  salvando = signal(false);
  erro = signal('');
  sucesso = signal('');

  filtroAnimalId = signal<number | null>(null);

  vacinasFiltradas = computed(() => {
    const id = this.filtroAnimalId();
    return id ? this.vacinas().filter((v) => v.animal_id === id) : this.vacinas();
  });

  // Campos do formulário
  animalId: number | null = null;
  tipo = '';
  dataAplicacao = this.hoje();
  dataProximaDose = '';
  observacoes = '';

  ngOnInit() {
    this.carregar();
  }

  carregar() {
    this.carregando.set(true);
    this.erro.set('');

    this.vacinaService.listar().subscribe({
      next: (lista) => {
        this.vacinas.set(lista);
        this.carregando.set(false);
      },
      error: () => {
        this.erro.set('Não foi possível carregar as vacinas.');
        this.carregando.set(false);
      },
    });

    this.tutorService.listar().subscribe({
      next: (tutores) =>
        this.animais.set(
          tutores.flatMap((t) =>
            t.animais.map((a) => ({ id: a.id, rotulo: `${a.nome} (${a.especie}) — Tutor: ${t.nome}` })),
          ),
        ),
      error: () => this.erro.set('Não foi possível carregar os animais.'),
    });
  }

  registrar() {
    this.erro.set('');
    this.sucesso.set('');

    if (!this.animalId) {
      this.erro.set('Selecione o animal vacinado.');
      return;
    }
    if (!this.tipo.trim()) {
      this.erro.set('Informe o tipo da vacina.');
      return;
    }
    if (!this.dataAplicacao) {
      this.erro.set('Informe a data de aplicação.');
      return;
    }
    if (this.dataAplicacao > this.hoje()) {
      this.erro.set('A data de aplicação não pode ser futura.');
      return;
    }
    if (this.dataProximaDose && this.dataProximaDose <= this.dataAplicacao) {
      this.erro.set('A próxima dose deve ser depois da data de aplicação.');
      return;
    }

    this.salvando.set(true);
    this.vacinaService
      .registrar({
        animal_id: Number(this.animalId),
        tipo: this.tipo.trim(),
        data_aplicacao: this.dataAplicacao,
        data_proxima_dose: this.dataProximaDose || null,
        observacoes: this.observacoes.trim() || null,
      })
      .subscribe({
        next: (criada) => {
          this.salvando.set(false);
          this.sucesso.set(`Vacina ${criada.tipo} registrada para ${criada.animal_nome}.`);
          this.tipo = '';
          this.dataAplicacao = this.hoje();
          this.dataProximaDose = '';
          this.observacoes = '';
          this.carregar();
        },
        error: (err) => {
          this.salvando.set(false);
          this.erro.set(this.mensagemErro(err, 'Erro ao registrar a vacina.'));
        },
      });
  }

  excluir(v: VacinaOut) {
    if (!confirm(`Remover o registro da vacina ${v.tipo} de ${v.animal_nome}?`)) return;
    this.erro.set('');
    this.sucesso.set('');
    this.vacinaService.excluir(v.id).subscribe({
      next: () => {
        this.sucesso.set('Registro de vacina removido.');
        this.carregar();
      },
      error: (err) => this.erro.set(this.mensagemErro(err, 'Erro ao remover a vacina.')),
    });
  }

  situacao(v: VacinaOut): SituacaoDose {
    if (!v.data_proxima_dose) return 'sem-previsao';
    const dias = this.diasAte(v.data_proxima_dose);
    if (dias < 0) return 'atrasada';
    return dias <= 30 ? 'proxima' : 'em-dia';
  }

  rotuloSituacao(v: VacinaOut): string {
    switch (this.situacao(v)) {
      case 'atrasada':
        return 'Dose atrasada';
      case 'proxima':
        return 'Vence em breve';
      case 'em-dia':
        return 'Em dia';
      default:
        return 'Sem previsão';
    }
  }

  private diasAte(data: string): number {
    const alvo = new Date(`${data}T00:00:00`);
    const hoje = new Date(`${this.hoje()}T00:00:00`);
    return Math.round((alvo.getTime() - hoje.getTime()) / 86_400_000);
  }

  /** Dia seguinte à aplicação: a próxima dose precisa ser depois dela. */
  minProximaDose(): string {
    if (!this.dataAplicacao) return '';
    const d = new Date(`${this.dataAplicacao}T00:00:00`);
    d.setDate(d.getDate() + 1);
    return this.formatar(d);
  }

  // Data local no formato AAAA-MM-DD (toISOString usaria UTC e poderia errar o dia)
  hoje(): string {
    return this.formatar(new Date());
  }

  private formatar(d: Date): string {
    const mes = String(d.getMonth() + 1).padStart(2, '0');
    const dia = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${mes}-${dia}`;
  }

  private mensagemErro(err: any, padrao: string): string {
    const detalhe = err?.error?.detail;
    if (typeof detalhe === 'string') return detalhe;
    // Erros de validação do FastAPI vêm como lista de objetos
    if (Array.isArray(detalhe) && detalhe[0]?.msg) {
      return String(detalhe[0].msg).replace(/^Value error, /, '');
    }
    return padrao;
  }
}
