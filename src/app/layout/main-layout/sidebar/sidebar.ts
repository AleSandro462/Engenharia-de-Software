import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../services/auth';
import { Icone } from '../../icone/icone';
import { classeAvatar, iniciais, rotuloPerfil } from '../avatar';
import { GRUPOS } from '../menu';

@Component({
  imports: [RouterLink, RouterLinkActive, Icone],
  selector: 'app-sidebar',
  styleUrl: './sidebar.css',
  templateUrl: './sidebar.html',
})
export class Sidebar {
  authService = inject(AuthService);
  private router = inject(Router);

  readonly iniciais = iniciais;
  readonly rotuloPerfil = rotuloPerfil;
  readonly classeAvatar = classeAvatar;

  // podeAcessar lê o usuário logado (signal): o menu se refaz ao trocar de usuário
  grupos = computed(() => {
    return GRUPOS.map((g) => ({
      ...g,
      itens: g.itens.filter((i) => this.authService.podeAcessar(i.secao)),
    })).filter((g) => g.itens.length > 0);
  });

  sair() {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
