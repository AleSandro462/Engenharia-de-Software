import { ChangeDetectorRef, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth';

/** REQ 03: tela aberta pelo link de recuperação, onde o usuário cria a nova senha. */
@Component({
  selector: 'app-redefinir-senha',
  imports: [FormsModule, RouterLink],
  styleUrl: '../login/login.css',
  templateUrl: './redefinir-senha.html',
})
export class RedefinirSenha {
  private authService = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);

  readonly token = inject(ActivatedRoute).snapshot.queryParamMap.get('token') ?? '';

  novaSenha = '';
  confirmacao = '';
  erroMensagem = this.token ? '' : 'Link de recuperação inválido. Peça um novo link.';
  sucessoMensagem = '';
  carregando = false;

  onSubmit() {
    if (!this.token) return;
    if (this.novaSenha.length < 6) {
      this.erroMensagem = 'A senha deve ter pelo menos 6 caracteres.';
      return;
    }
    if (this.novaSenha !== this.confirmacao) {
      this.erroMensagem = 'As senhas não conferem.';
      return;
    }

    this.carregando = true;
    this.erroMensagem = '';

    this.authService.redefinirSenha(this.token, this.novaSenha).subscribe({
      next: (resposta) => {
        this.carregando = false;
        this.sucessoMensagem = resposta.mensagem;
        this.novaSenha = '';
        this.confirmacao = '';
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.carregando = false;
        const detalhe = err?.error?.detail;
        this.erroMensagem =
          typeof detalhe === 'string' ? detalhe : 'Não foi possível alterar a senha. Tente novamente.';
        this.cdr.detectChanges();
      },
    });
  }
}
