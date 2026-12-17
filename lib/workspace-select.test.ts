import { describe, expect, it } from 'vitest';
import { chooseWorkspaceId } from './workspace-select';

const workspaces = [
  { id: 'w-padrao', ativo: true },
  { id: 'w-ana', ativo: true },
  { id: 'w-velho', ativo: false }
];

describe('chooseWorkspaceId', () => {
  it('cookie de um cliente ativo que existe: vale o do cookie', () => {
    expect(chooseWorkspaceId({ cookie: 'w-ana', workspaces, defaultId: 'w-padrao' })).toBe('w-ana');
  });

  it('sem cookie: cai na empresa padrão', () => {
    expect(chooseWorkspaceId({ cookie: undefined, workspaces, defaultId: 'w-padrao' })).toBe('w-padrao');
    expect(chooseWorkspaceId({ cookie: null, workspaces, defaultId: 'w-padrao' })).toBe('w-padrao');
    expect(chooseWorkspaceId({ cookie: '   ', workspaces, defaultId: 'w-padrao' })).toBe('w-padrao');
  });

  it('cookie de empresa que não existe (apagada ou inventada no navegador): cai na padrão', () => {
    expect(chooseWorkspaceId({ cookie: 'w-fantasma', workspaces, defaultId: 'w-padrao' })).toBe('w-padrao');
    expect(chooseWorkspaceId({ cookie: "x' OR 1=1 --", workspaces, defaultId: 'w-padrao' })).toBe('w-padrao');
    expect(chooseWorkspaceId({ cookie: 'w-ana', workspaces: [], defaultId: 'w-padrao' })).toBe('w-padrao');
  });

  it('cookie de cliente inativo: cai na padrão (os dados ficam, mas ele não é mais o ativo)', () => {
    expect(chooseWorkspaceId({ cookie: 'w-velho', workspaces, defaultId: 'w-padrao' })).toBe('w-padrao');
  });

  it('o cookie com espaços nas pontas ainda acha a empresa', () => {
    expect(chooseWorkspaceId({ cookie: ' w-ana ', workspaces, defaultId: 'w-padrao' })).toBe('w-ana');
  });
});
