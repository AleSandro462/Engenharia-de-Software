import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  // Dependem de parâmetros da URL (?token= e ?sessao=expirada), que não
  // existem no pré-render do build; por isso renderizam só no navegador
  {
    path: 'redefinir-senha',
    renderMode: RenderMode.Client
  },
  {
    path: 'login',
    renderMode: RenderMode.Client
  },
  {
    path: '**',
    renderMode: RenderMode.Prerender
  }
];
