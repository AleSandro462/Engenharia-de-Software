import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService, Usuario } from '../../services/auth';
import { Perfil, UsuarioAlteracao, UsuarioService } from '../../services/usuario';

interface FormUsuario {
  nome: string;
  email: string;
  perfil: Perfil;
  senha: string;
}

@Component({
  selector: 'app-usuarios',
  imports: [FormsModule],
  styleUrls: ['../pagina-cadastro.css', './usuarios.css'],
  templateUrl: './usuarios.html',
})
export class Usuarios implements OnInit {
  private service = inject(UsuarioService);
  private auth = inject(AuthService);

  readonly perfis: { valor: Perfil; rotulo: string }[] = [
    { valor: 'administrador', rotulo: 'Administrador' },
    { valor: 'recepcionista', rotulo: 'Recepcionista' },
    { valor: 'veterinario', rotulo: 'Veterinário' },
  ];

  usuarios = signal<Usuario[]>([]);
  erro = signal('');
  sucesso = signal('');
  editandoId = signal<number | null>(null);
  filtro = '';

  form: FormUsuario = this.novoFormulario();

  ngOnInit() {
    this.carregar();
  }

  novoFormulario(): FormUsuario {
    return { nome: '', email: '', perfil: 'recepcionista', senha: '' };
  }

  carregar() {
    this.service.listar().subscribe({
      next: (lista) => this.usuarios.set(lista),
      error: () => this.erro.set('Não foi possível carregar os usuários.'),
    });
  }

  usuariosFiltrados(): Usuario[] {
    const termo = this.filtro.trim().toLowerCase();
    if (!termo) return this.usuarios();
    return this.usuarios().filter(
      (u) => u.nome.toLowerCase().includes(termo) || u.email.toLowerCase().includes(termo)
    );
  }

  rotuloPerfil(perfil: string): string {
    return this.perfis.find((p) => p.valor === perfil)?.rotulo ?? perfil;
  }

  ehUsuarioLogado(id: number): boolean {
    return this.auth.usuarioLogado()?.id === id;
  }

  private extrairErro(err: any, padrao: string): string {
    const detail = err?.error?.detail;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail) && detail.length > 0) {
      return detail[0].msg?.replace('Value error, ', '') || padrao;
    }
    return padrao;
  }

  salvar() {
    this.erro.set('');
    this.sucesso.set('');

    const id = this.editandoId();
    if (id !== null) {
      const dados: UsuarioAlteracao = {
        nome: this.form.nome,
        email: this.form.email,
        perfil: this.form.perfil,
      };
      if (this.form.senha) dados.senha = this.form.senha;

      this.service.atualizar(id, dados).subscribe({
        next: (usuario) => {
          this.auth.atualizarSessao(usuario);
          this.sucesso.set('Usuário atualizado com sucesso!');
          this.cancelarEdicao();
          this.carregar();
        },
        error: (err) => this.erro.set(this.extrairErro(err, 'Erro ao atualizar usuário.')),
      });
    } else {
      const { nome, email, senha } = this.form;
      this.service.cadastrar({ nome, email, senha }).subscribe({
        next: (usuario) => {
          this.sucesso.set(
            `Usuário cadastrado com o perfil ${this.rotuloPerfil(usuario.perfil)}.`
          );
          this.form = this.novoFormulario();
          this.carregar();
        },
        error: (err) => this.erro.set(this.extrairErro(err, 'Erro ao cadastrar usuário.')),
      });
    }
  }

  editar(usuario: Usuario) {
    this.erro.set('');
    this.sucesso.set('');
    this.editandoId.set(usuario.id);
    this.form = {
      nome: usuario.nome,
      email: usuario.email,
      perfil: usuario.perfil as Perfil,
      senha: '',
    };
  }

  cancelarEdicao() {
    this.editandoId.set(null);
    this.form = this.novoFormulario();
  }

  excluir(usuario: Usuario) {
    if (this.ehUsuarioLogado(usuario.id)) return;
    if (!confirm(`Excluir o usuário ${usuario.nome}? Ele perderá o acesso ao sistema.`)) return;

    this.erro.set('');
    this.sucesso.set('');
    this.service.excluir(usuario.id).subscribe({
      next: () => {
        if (this.editandoId() === usuario.id) this.cancelarEdicao();
        this.sucesso.set('Usuário excluído.');
        this.carregar();
      },
      error: (err) => this.erro.set(this.extrairErro(err, 'Erro ao excluir usuário.')),
    });
  }
}
