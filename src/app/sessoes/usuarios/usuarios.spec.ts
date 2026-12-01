import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Usuarios } from './usuarios';
import { AuthService, Usuario } from '../../services/auth';

const API = 'http://localhost:8000/usuarios/';

const ADMIN: Usuario = { id: 1, nome: 'Administrador', email: 'admin@vetcare.com', perfil: 'administrador' };
const ANA: Usuario = { id: 2, nome: 'Ana', email: 'ana@x.com', perfil: 'recepcionista' };

describe('Usuarios', () => {
  let component: Usuarios;
  let fixture: ComponentFixture<Usuarios>;
  let http: HttpTestingController;
  let auth: AuthService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Usuarios],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    auth = TestBed.inject(AuthService);
    auth.usuarioLogado.set(ADMIN);
    http = TestBed.inject(HttpTestingController);

    fixture = TestBed.createComponent(Usuarios);
    component = fixture.componentInstance;
    fixture.detectChanges();
    http.expectOne(API).flush([ADMIN, ANA]);
  });

  afterEach(() => http.verify());

  it('lista os usuários ao abrir a tela', () => {
    expect(component.usuarios().length).toBe(2);
  });

  it('filtra por nome ou e-mail', () => {
    component.filtro = 'ana@';
    expect(component.usuariosFiltrados()).toEqual([ANA]);
  });

  it('cadastra sem enviar perfil (definido pelo backend, ADR 07)', () => {
    component.form = { nome: 'Bia', email: 'bia@x.com', perfil: 'administrador', senha: '123456' };
    component.salvar();

    const req = http.expectOne(API);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ nome: 'Bia', email: 'bia@x.com', senha: '123456' });
    req.flush({ id: 3, nome: 'Bia', email: 'bia@x.com', perfil: 'recepcionista' });
    http.expectOne(API).flush([ADMIN, ANA]);

    expect(component.sucesso()).toContain('Recepcionista');
  });

  it('altera sem enviar a senha quando ela fica em branco', () => {
    component.editar(ANA);
    component.form.nome = 'Ana Maria';
    component.salvar();

    const req = http.expectOne(`${API}2`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ nome: 'Ana Maria', email: 'ana@x.com', perfil: 'recepcionista' });
    req.flush({ ...ANA, nome: 'Ana Maria' });
    http.expectOne(API).flush([]);

    expect(component.editandoId()).toBeNull();
  });

  it('mostra a mensagem de erro do backend', () => {
    component.editar(ADMIN);
    component.form.perfil = 'recepcionista';
    component.salvar();

    http
      .expectOne(`${API}1`)
      .flush({ detail: 'Não é possível alterar o perfil do único administrador' }, { status: 400, statusText: 'Bad Request' });

    expect(component.erro()).toBe('Não é possível alterar o perfil do único administrador');
  });

  it('não exclui a própria conta', () => {
    component.excluir(ADMIN);
    http.expectNone(`${API}1`);
  });

  it('exclui outro usuário após confirmação', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    component.excluir(ANA);

    const req = http.expectOne(`${API}2`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null);
    http.expectOne(API).flush([ADMIN]);

    expect(component.usuarios()).toEqual([ADMIN]);
  });
});
