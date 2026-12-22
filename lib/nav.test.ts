import { describe, expect, it } from 'vitest';
import { buildCommands, filterCommands, isActivePath, moveIndex, MOBILE_MAIN_IDS, NAV_GROUPS, NAV_ITEMS, normalizeText, screenForShortcut, groupForPath, groupItems } from './nav';
import { parseThemeMode, toggledTheme } from './theme';

describe('normalizeText', () => {
  it('tira acentos e caixa', () => {
    expect(normalizeText('  Calendário ')).toBe('calendario');
  });
});

describe('filterCommands', () => {
  const commands = buildCommands();

  it('sem texto devolve tudo', () => {
    expect(filterCommands(commands, '  ')).toHaveLength(commands.length);
  });

  it('acha pelo começo do nome, sem acento', () => {
    expect(filterCommands(commands, 'cal').map((c) => c.id)).toContain('calendario');
  });

  it('acha por palavra-chave', () => {
    expect(filterCommands(commands, 'cores').map((c) => c.id)).toEqual(expect.arrayContaining(['marca', 'tema']));
  });

  it('exige todas as palavras digitadas', () => {
    expect(filterCommands(commands, 'criar cores')).toEqual([]);
  });

  it('não devolve nada para texto sem correspondência', () => {
    expect(filterCommands(commands, 'zzzz')).toEqual([]);
  });

  it('inclui a conexão do Instagram e as ações rápidas', () => {
    const ids = commands.map((c) => c.id);
    expect(ids).toEqual(expect.arrayContaining(['instagram', 'tema', 'sair']));
    expect(commands.find((c) => c.id === 'sair')?.href).toBeUndefined();
  });
});

describe('NAV_ITEMS', () => {
  it('a tela Posts é achada também por "insights"', () => {
    expect(filterCommands(buildCommands(), 'insights').map((c) => c.id)).toContain('posts');
  });

  it('segue a ordem dos grupos da navegação', () => {
    expect(NAV_ITEMS.map((i) => i.id)).toEqual(['marca', 'negocio', 'instagram', 'pesquisa', 'estrategia', 'funil', 'trafego', 'campanha', 'pipelines', 'criar', 'pedidos', 'roteiros', 'calendario', 'aprovacoes', 'visao-geral', 'anuncios', 'posts', 'stories', 'publico', 'relatorios', 'equipe', 'clientes', 'custos']);
  });

  it('toda tela tem grupo, e os grupos vêm juntos e na ordem da navegação', () => {
    const order = NAV_ITEMS.map((i) => NAV_GROUPS.indexOf(i.group!));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('a barra do celular tem 4 telas que existem', () => {
    expect(MOBILE_MAIN_IDS).toHaveLength(4);
    expect(NAV_ITEMS.map((i) => i.id)).toEqual(expect.arrayContaining([...MOBILE_MAIN_IDS]));
  });

  it('cada atalho "G depois letra" é único e leva a uma tela', () => {
    const letters = NAV_ITEMS.map((i) => i.shortcut);
    expect(new Set(letters).size).toBe(letters.length);
    expect(screenForShortcut('P')?.href).toBe('/posts');
    expect(screenForShortcut('v')?.href).toBe('/visao-geral');
    expect(screenForShortcut('o')?.href).toBe('/custos');
    expect(screenForShortcut('l')?.href).toBe('/clientes');
    expect(screenForShortcut('z')).toBeUndefined();
  });

  it('a paleta mostra a dica do atalho e tem o comando dos dados de exemplo', () => {
    const commands = buildCommands();
    expect(commands.find((c) => c.id === 'posts')?.hint).toBe('G depois P');
    expect(filterCommands(commands, 'demo').map((c) => c.id)).toContain('exemplo');
  });

  it('tem uma única ação principal, o Criar post', () => {
    expect(NAV_ITEMS.filter((i) => i.create).map((i) => i.id)).toEqual(['criar']);
  });
});

describe('grupos do menu lateral', () => {
  it('os grupos e a ação principal alcançam todas as telas, sem repetir', () => {
    const ids = [...NAV_ITEMS.filter((i) => i.create), ...NAV_GROUPS.flatMap(groupItems)].map((i) => i.id);
    expect(ids.sort()).toEqual(NAV_ITEMS.map((i) => i.id).sort());
  });

  it('cabe em 650 px: o maior grupo aberto tem no máximo 7 telas', () => {
    expect(Math.max(...NAV_GROUPS.map((g) => groupItems(g).length))).toBeLessThanOrEqual(7);
  });

  it('abre o grupo da tela atual, e nenhum fora dos grupos', () => {
    expect(groupForPath('/')).toBe('Produzir');
    expect(groupForPath('/posts/x')).toBe('Resultados');
    expect(groupForPath('/custos')).toBe('Agência');
    expect(groupForPath('/instagram')).toBe('Começar');
    expect(groupForPath('/login')).toBeNull();
  });
});

describe('isActivePath', () => {
  it('a raiz só vale para a raiz', () => {
    expect(isActivePath('/', '/')).toBe(true);
    expect(isActivePath('/', '/calendario')).toBe(false);
  });
  it('vale para a rota e para o que fica dentro dela', () => {
    expect(isActivePath('/posts', '/posts')).toBe(true);
    expect(isActivePath('/posts', '/posts/x')).toBe(true);
    expect(isActivePath('/posts', '/postsx')).toBe(false);
  });
});

describe('moveIndex', () => {
  it('dá a volta nas duas pontas', () => {
    expect(moveIndex(0, -1, 4)).toBe(3);
    expect(moveIndex(3, 1, 4)).toBe(0);
    expect(moveIndex(0, 1, 0)).toBe(0);
  });
});

describe('tema', () => {
  it('abre em escuro e só reconhece o claro guardado', () => {
    expect(parseThemeMode(null)).toBe('dark');
    expect(parseThemeMode('azul')).toBe('dark');
    expect(parseThemeMode('light')).toBe('light');
  });
  it('alterna entre os dois', () => {
    expect(toggledTheme('dark')).toBe('light');
    expect(toggledTheme('light')).toBe('dark');
  });
});
