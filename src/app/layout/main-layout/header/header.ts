import { Component, HostListener, OnInit, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { NotificacaoService } from '../../../services/notificacao';

@Component({
  imports: [],
  selector: 'app-header',
  styleUrl: './header.css',
  templateUrl: './header.html',
})
export class Header implements OnInit {
  private router = inject(Router);
  notificacaoService = inject(NotificacaoService);

  ngOnInit(): void {
    this.notificacaoService.atualizarContador();

    this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe(() => this.notificacaoService.atualizarContador());
  }

  @HostListener('window:focus')
  aoFocarJanela(): void {
    this.notificacaoService.atualizarContador();
  }

  /** Abre a Agenda já com o modal "Novo agendamento" aberto (REQ 07). */
  novoAgendamento(): void {
    this.router.navigate(['/agenda'], { queryParams: { novo: 1 } });
  }

  abrirNotificacoes(): void {
    this.router.navigate(['/notificacoes']);
  }
}