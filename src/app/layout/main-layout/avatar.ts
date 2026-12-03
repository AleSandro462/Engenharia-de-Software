/** Avatar do usuário logado: iniciais do nome, com a cor do perfil. */

const ROTULO_PERFIL: Record<string, string> = {
  administrador: 'Administrador',
  recepcionista: 'Recepcionista',
  veterinario: 'Veterinário',
};

/** Primeira letra do primeiro e do último nome ("Lucas Cerqueira Campos" -> "LC"). */
export function iniciais(nome: string | null | undefined): string {
  const partes = (nome ?? '').trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '?';
  const primeira = partes[0][0];
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : '';
  return (primeira + ultima).toUpperCase();
}

export function rotuloPerfil(perfil: string | null | undefined): string {
  const chave = (perfil ?? '').toLowerCase();
  return ROTULO_PERFIL[chave] ?? perfil ?? '';
}

/** Classe CSS com a cor do perfil (avatar-veterinario, avatar-recepcionista...). */
export function classeAvatar(perfil: string | null | undefined): string {
  const chave = (perfil ?? '').toLowerCase();
  return chave in ROTULO_PERFIL ? `avatar-${chave}` : 'avatar-padrao';
}
