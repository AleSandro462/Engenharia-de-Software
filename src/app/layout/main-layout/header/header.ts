import { Component, HostListener, OnInit, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { NotificacaoService } from '../../../services/notificacao';
import { AuthService } from '../../../services/auth';
import { classeAvatar, iniciais, rotuloPerfil } from '../avatar';
import { paginaDaUrl } from '../menu';
import { Icone } from '../../icone/icone';

@Component({
  imports: [Icone],
  selector: 'app-header',
  styleUrl: './header.css',
  templateUrl: './header.html',
})
export class Header implements OnInit {
  private router = inject(Router);
  private authService = inject(AuthService);
  notificacaoService = inject(NotificacaoService);

  usuario = this.authService.usuarioLogado;
  menuAberto = signal(false);
  pagina = signal(paginaDaUrl(this.router.url));

  readonly iniciais = iniciais;
  readonly rotuloPerfil = rotuloPerfil;
  readonly classeAvatar = classeAvatar;

  ngOnInit(): void {
    this.notificacaoService.atualizarContador();

    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((evento) => {
        this.pagina.set(paginaDaUrl(evento.urlAfterRedirects));
        this.menuAberto.set(false);
        this.notificacaoService.atualizarContador();
      });
  }

  @HostListener('window:focus')
  aoFocarJanela(): void {
    this.notificacaoService.atualizarContador();
  }

  podeAgendar(): boolean {
    return this.authService.podeAcessar('agenda');
  }

  podeVerNotificacoes(): boolean {
    return this.authService.podeAcessar('notificacoes');
  }

  /** Fecha o menu do perfil ao clicar fora dele ou apertar Esc. */
  @HostListener('document:click')
  @HostListener('document:keydown.escape')
  fecharMenu(): void {
    this.menuAberto.set(false);
  }

  alternarMenu(evento: Event): void {
    evento.stopPropagation();
    this.menuAberto.update((aberto) => !aberto);
  }

  sair(): void {
    this.menuAberto.set(false);
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  /** Abre a Agenda já com o modal "Novo agendamento" aberto (REQ 07). */
  novoAgendamento(): void {
    this.router.navigate(['/agenda'], { queryParams: { novo: 1 } });
  }

  abrirNotificacoes(): void {
    this.router.navigate(['/notificacoes']);
  }
}
