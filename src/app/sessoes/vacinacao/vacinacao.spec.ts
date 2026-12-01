import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Vacinacao } from './vacinacao';

describe('Vacinacao', () => {
  let component: Vacinacao;
  let fixture: ComponentFixture<Vacinacao>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Vacinacao],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Vacinacao);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne((r) => r.url.endsWith('/vacinas/')).flush([]);
    http.expectOne((r) => r.url.endsWith('/tutores/')).flush([]);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('exige animal e tipo antes de registrar', () => {
    component.registrar();
    http.expectNone((r) => r.method === 'POST');
    expect(component.erro()).toContain('animal');
  });

  it('recusa próxima dose que não seja depois da aplicação', () => {
    component.animalId = 1;
    component.tipo = 'Antirrábica';
    component.dataAplicacao = '2026-12-01';
    component.dataProximaDose = '2026-12-01';
    component.registrar();
    http.expectNone((r) => r.method === 'POST');
    expect(component.erro()).toContain('próxima dose');
  });

  it('recusa data de aplicação futura', () => {
    component.animalId = 1;
    component.tipo = 'Antirrábica';
    component.dataAplicacao = '2999-01-01';
    component.registrar();
    http.expectNone((r) => r.method === 'POST');
    expect(component.erro()).toContain('futura');
  });

  it('a próxima dose só pode ser escolhida a partir do dia seguinte à aplicação', () => {
    component.dataAplicacao = '2026-12-31';
    expect(component.minProximaDose()).toBe('2027-01-01');
  });

  it('classifica a situação da dose', () => {
    const base = { id: 1, animal_id: 1, tipo: 'V10', data_aplicacao: '2020-01-01', observacoes: null,
      registrada_em: '', animal_nome: 'Rex', animal_especie: 'Cão', tutor_nome: 'Ana' };
    expect(component.situacao({ ...base, data_proxima_dose: null })).toBe('sem-previsao');
    expect(component.situacao({ ...base, data_proxima_dose: '2000-01-01' })).toBe('atrasada');
    expect(component.situacao({ ...base, data_proxima_dose: '2999-01-01' })).toBe('em-dia');
  });
});
