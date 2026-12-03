import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../services/auth';
import { classeAvatar, iniciais, rotuloPerfil } from '../avatar';

@Component({
  imports: [RouterLink, RouterLinkActive],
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

  sair() {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}