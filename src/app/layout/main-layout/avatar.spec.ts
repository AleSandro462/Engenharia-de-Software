import { classeAvatar, iniciais, rotuloPerfil } from './avatar';

describe('avatar', () => {
  it('usa a primeira letra do primeiro e do último nome', () => {
    expect(iniciais('LUCAS CERQUEIRA CAMPOS')).toBe('LC');
    expect(iniciais('  marina  ')).toBe('M');
    expect(iniciais(undefined)).toBe('?');
  });

  it('mostra o perfil por extenso e com a cor certa', () => {
    expect(rotuloPerfil('veterinario')).toBe('Veterinário');
    expect(classeAvatar('recepcionista')).toBe('avatar-recepcionista');
    expect(classeAvatar('outro')).toBe('avatar-padrao');
  });
});
