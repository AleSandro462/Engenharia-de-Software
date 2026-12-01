import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { RecuperarSenha } from './recuperar-senha';

const URL = 'http://localhost:8000/usuarios/recuperar-senha';

describe('RecuperarSenha (REQ 03)', () => {
  let component: RecuperarSenha;
  let fixture: ComponentFixture<RecuperarSenha>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RecuperarSenha],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(RecuperarSenha);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('exige o e-mail', () => {
    component.onSubmit();
    http.expectNone(URL);
    expect(component.erroMensagem).toBe('Informe o seu e-mail.');
  });

  it('envia o pedido e mostra a mensagem da API', () => {
    component.email = 'ana@x.com';
    component.onSubmit();

    const req = http.expectOne(URL);
    expect(req.request.body).toEqual({ email: 'ana@x.com' });
    req.flush({ mensagem: 'Se o e-mail estiver cadastrado, você receberá as instruções.' });

    expect(component.sucessoMensagem).toContain('Se o e-mail estiver cadastrado');
    expect(component.carregando).toBe(false);
  });

  it('mostra erro quando a API falha', () => {
    component.email = 'ana@x.com';
    component.onSubmit();
    http.expectOne(URL).flush(null, { status: 500, statusText: 'Erro' });
    expect(component.erroMensagem).toContain('Não foi possível');
  });
});
