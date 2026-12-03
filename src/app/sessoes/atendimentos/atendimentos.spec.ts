import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { of } from 'rxjs';
import { AtendimentoService, ConsultaPendente, FilaAtendimento } from '../../services/atendimento';
import { AuthService } from '../../services/auth';
import { Atendimentos } from './atendimentos';

function iso(deslocamentoDias: number): string {
  const d = new Date();
  d.setDate(d.getDate() + deslocamentoDias);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function consulta(id: number, data: string, animal: string): ConsultaPendente {
  return {
    id, data, hora_inicio: '10:00:00', tipo: 'Consulta', status: 'aguardando',
    animal_id: id, animal_nome: animal, tutor_id: 1, tutor_nome: 'Ana', veterinario_id: 2,
  };
}

const FILA: FilaAtendimento = {
  veterinario: { id: 2, nome: 'Dra. Marina Souza', especialidade: 'Clínica geral' },
  somente_proprias: true,
  consultas: [
    consulta(1, iso(-3), 'Loki'),
    consulta(2, iso(0), 'Thor'),
    consulta(3, iso(0), 'Mel'),
    consulta(4, iso(2), 'Rex'),
  ],
};

describe('Atendimentos', () => {
  let component: Atendimentos;
  let fixture: ComponentFixture<Atendimentos>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Atendimentos],
      providers: [
        provideHttpClient(),
        { provide: AtendimentoService, useValue: { carregarFila: () => of(FILA) } },
        { provide: AuthService, useValue: { ehVeterinario: () => true, usuarioLogado: () => ({ nome: 'Marina', email: 'marina@vetcare.com' }) } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Atendimentos);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('separa a fila em hoje, pendentes e próximos dias', () => {
    expect(component.doDia().map((c) => c.animal_nome)).toEqual(['Thor', 'Mel']);
    expect(component.atrasadas().map((c) => c.animal_nome)).toEqual(['Loki']);
    expect(component.proximas().map((c) => c.animal_nome)).toEqual(['Rex']);
    expect(component.proximoPaciente()?.animal_nome).toBe('Thor');
    expect(component.aba()).toBe('hoje');
  });

  it('só deixa atender a partir do dia da consulta', () => {
    const [atrasada, deHoje, , futura] = FILA.consultas;
    expect(component.podeAtender(atrasada)).toBe(true);
    expect(component.podeAtender(deHoje)).toBe(true);
    expect(component.podeAtender(futura)).toBe(false);

    component.iniciarAtendimento(futura);
    expect(component.consultaSelecionada()).toBeNull();
  });

  it('mostra a consulta de um colega, mas não deixa atender', () => {
    const doColega = { ...consulta(9, iso(0), 'Bob'), veterinario_id: 3 };
    expect(component.ehMinha(doColega)).toBe(false);
    expect(component.podeAtender(doColega)).toBe(false);

    component.iniciarAtendimento(doColega);
    expect(component.consultaSelecionada()).toBeNull();
    expect(component.erro()).toContain('outro veterinário');
  });

  it('filtra por pet ou tutor', () => {
    component.busca.set('mel');
    expect(component.doDia().map((c) => c.animal_nome)).toEqual(['Mel']);
    expect(component.atrasadas()).toEqual([]);
  });
});
