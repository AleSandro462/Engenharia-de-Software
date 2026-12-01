import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Relatorios } from './relatorios';
import { RelatorioGerencial } from '../../services/relatorio';

// Relatório completo: se a tela renderizar depois do flush, todos os campos existem
const RELATORIO_VAZIO: RelatorioGerencial = {
  inicio: null,
  fim: null,
  gerado_em: '2026-12-01T10:00:00',
  total_atendimentos: 0,
  atendimentos_por_veterinario: [],
  atendimentos: [],
  total_animais: 0,
  animais_por_especie: [],
  animais: [],
  total_consultas: 0,
  consultas_por_status: [],
  consultas: [],
  total_vacinas_aplicadas: 0,
  vacinas_por_tipo: [],
  financeiro: {
    total_recebido: 0,
    total_pendente: 0,
    qtd_pagos: 0,
    qtd_pendentes: 0,
    ticket_medio: 0,
    por_forma_pagamento: [],
  },
};

describe('Relatorios', () => {
  let component: Relatorios;
  let fixture: ComponentFixture<Relatorios>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Relatorios],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Relatorios);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  it('should create e pedir o relatório gerencial', () => {
    expect(component).toBeTruthy();
    http.expectOne((r) => r.url.endsWith('/relatorios/gerencial')).flush(RELATORIO_VAZIO);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Todo o período');
  });

  it('não gera o relatório quando a data inicial é maior que a final', () => {
    http.expectOne((r) => r.url.endsWith('/relatorios/gerencial')).flush(RELATORIO_VAZIO);
    component.inicio = '2026-12-10';
    component.fim = '2026-12-01';
    component.gerar();
    http.expectNone((r) => r.url.endsWith('/relatorios/gerencial'));
    expect(component.erro()).toContain('data inicial');
  });
});
