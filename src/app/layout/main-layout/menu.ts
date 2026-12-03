/** Itens do menu lateral, agrupados por assunto. Também dão o título da página no cabeçalho. */
export interface ItemMenu {
  secao: string;
  rotulo: string;
  icone: string;
}

export const GRUPOS: { titulo: string; itens: ItemMenu[] }[] = [
  {
    titulo: '',
    itens: [{ secao: 'dashboard', rotulo: 'Dashboard', icone: 'dashboard' }],
  },
  {
    titulo: 'Clínica',
    itens: [
      { secao: 'agenda', rotulo: 'Agenda', icone: 'agenda' },
      { secao: 'atendimentos', rotulo: 'Atendimentos', icone: 'atendimento' },
      { secao: 'prontuarios', rotulo: 'Prontuários', icone: 'prontuario' },
      { secao: 'vacinacao', rotulo: 'Vacinação', icone: 'vacina' },
      { secao: 'notificacoes', rotulo: 'Notificações', icone: 'sino' },
    ],
  },
  {
    titulo: 'Cadastros',
    itens: [
      { secao: 'tutores', rotulo: 'Tutores e Animais', icone: 'pata' },
      { secao: 'veterinarios', rotulo: 'Veterinários', icone: 'estetoscopio' },
      { secao: 'usuarios', rotulo: 'Usuários', icone: 'usuarios' },
    ],
  },
  {
    titulo: 'Gestão',
    itens: [
      { secao: 'financeiro', rotulo: 'Financeiro', icone: 'carteira' },
      { secao: 'relatorios', rotulo: 'Relatórios', icone: 'grafico' },
    ],
  },
];

/** Grupo e título da página a partir da URL (ex.: /agenda -> Clínica / Agenda). */
export function paginaDaUrl(url: string): { grupo: string; titulo: string } {
  const secao = url.split(/[?#]/)[0].split('/').filter(Boolean)[0] ?? '';
  for (const g of GRUPOS) {
    const item = g.itens.find((i) => i.secao === secao);
    if (item) return { grupo: g.titulo, titulo: item.rotulo };
  }
  return { grupo: '', titulo: 'VetCare' };
}
