import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { RedefinirSenha } from './redefinir-senha';

const URL = 'http://localhost:8000/usuarios/redefinir-senha';

function criar(token: string | null) {
  TestBed.configureTestingModule({
    imports: [RedefinirSenha],
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([]),
      {
        provide: ActivatedRoute,
        useValue: { snapshot: { queryParamMap: convertToParamMap(token ? { token } : {}) } },
      },
    ],
  });
  const fixture = TestBed.createComponent(RedefinirSenha);
  fixture.detectChanges();
  return {
    fixture,
    component: fixture.componentInstance,
    http: TestBed.inject(HttpTestingController),
  };
}

describe('RedefinirSenha (REQ 03)', () => {
  it('sem token na URL, avisa e não mostra o formulário', () => {
    const { component, fixture } = criar(null);
    expect(component.erroMensagem).toContain('Link de recuperação inválido');
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
  });

  it('confere a confirmação da senha antes de enviar', () => {
    const { component, http } = criar('abc');
    component.novaSenha = 'senha-nova';
    component.confirmacao = 'outra';
    component.onSubmit();
    http.expectNone(URL);
    expect(component.erroMensagem).toBe('As senhas não conferem.');
  });

  it('exige no mínimo 6 caracteres', () => {
    const { component, http } = criar('abc');
    component.novaSenha = '123';
    component.confirmacao = '123';
    component.onSubmit();
    http.expectNone(URL);
    expect(component.erroMensagem).toContain('6 caracteres');
  });

  it('envia token e nova senha e mostra o sucesso', () => {
    const { component, http, fixture } = criar('abc');
    component.novaSenha = 'senha-nova';
    component.confirmacao = 'senha-nova';
    component.onSubmit();

    const req = http.expectOne(URL);
    expect(req.request.body).toEqual({ token: 'abc', nova_senha: 'senha-nova' });
    req.flush({ mensagem: 'Senha alterada com sucesso. Entre com a nova senha.' });
    fixture.detectChanges();

    expect(component.sucessoMensagem).toContain('Senha alterada');
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
    expect(fixture.nativeElement.querySelector('a.botao-link').textContent).toContain('Ir para o login');
  });

  it('mostra a mensagem da API para link vencido', () => {
    const { component, http } = criar('vencido');
    component.novaSenha = 'senha-nova';
    component.confirmacao = 'senha-nova';
    component.onSubmit();
    http
      .expectOne(URL)
      .flush({ detail: 'Link inválido ou expirado. Peça uma nova recuperação de senha.' }, { status: 400, statusText: 'Bad Request' });
    expect(component.erroMensagem).toContain('Link inválido ou expirado');
  });
});
