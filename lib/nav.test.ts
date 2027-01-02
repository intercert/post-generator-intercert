import { describe, expect, it } from 'vitest';
import { buildCommands, filterCommands, isActivePath, MOBILE_MORE, MOBILE_SECTIONS, moveIndex, NAV_GROUPS, NAV_ITEMS, NAV_PARTS, NAV_SECTIONS, normalizeText, screenForShortcut, groupForPath, groupItems, sectionTabs } from './nav';
import { campaignHref, LEGACY_ROUTES } from './campaign/steps';
import { resultsHref } from '@/screens/Resultados/view-state';
import { redirectHref } from '@/screens/CriarPost/modes';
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
  it('as publicações são achadas também por "insights"', () => {
    expect(filterCommands(buildCommands(), 'insights').map((c) => c.id)).toContain('posts');
  });

  it('segue a ordem dos grupos da navegação', () => {
    expect(NAV_ITEMS.map((i) => i.id)).toEqual(['inicio', 'aprovacoes', 'campanha', 'produtos', 'calendario', 'criar', 'leads', 'leads-crm', 'caixa', 'links', 'visao-geral', 'marca', 'negocio', 'instagram', 'equipe', 'custos', 'clientes']);
  });

  it('toda tela tem grupo, e os grupos vêm juntos e na ordem da navegação', () => {
    const order = NAV_ITEMS.map((i) => NAV_GROUPS.indexOf(i.group!));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('cada atalho "G depois letra" é único e leva a uma tela ou parte dela', () => {
    const letters = [...NAV_ITEMS, ...NAV_PARTS].map((i) => i.shortcut).filter(Boolean);
    expect(new Set(letters).size).toBe(letters.length);
    expect(screenForShortcut('P')?.href).toBe('/visao-geral?ver=publicacoes');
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

describe('seções do menu', () => {
  it('são seis itens, na ordem do fluxo, e o primeiro é o Início', () => {
    expect(NAV_SECTIONS.map((s) => s.label)).toEqual(['Início', 'Campanha', 'Calendário', 'Vendas', 'Resultados', 'Ajustes']);
    expect(NAV_SECTIONS.map((s) => s.item.href)).toEqual(['/inicio', '/campanha', '/calendario', '/leads', '/visao-geral', '/marca']);
  });

  it('as seções alcançam todas as telas, sem repetir', () => {
    expect(NAV_GROUPS.flatMap(groupItems).map((i) => i.id).sort()).toEqual(NAV_ITEMS.map((i) => i.id).sort());
  });

  it('no celular, a barra e o "Mais" juntos têm todas as seções, sem repetir', () => {
    expect(MOBILE_SECTIONS.map((s) => s.label)).toEqual(['Início', 'Campanha', 'Calendário', 'Vendas', 'Resultados']);
    expect(MOBILE_MORE.map((s) => s.label)).toEqual(['Ajustes']);
    expect(MOBILE_SECTIONS.length + MOBILE_MORE.length).toBe(NAV_SECTIONS.length);
  });

  it('acha a seção da tela atual, e nenhuma fora do menu', () => {
    expect(groupForPath('/')).toBe('Calendário');
    expect(groupForPath('/inicio')).toBe('Início');
    expect(groupForPath('/visao-geral')).toBe('Resultados');
    expect(groupForPath('/relatorios/mensal')).toBe('Resultados');
    expect(groupForPath('/custos')).toBe('Ajustes');
    expect(groupForPath('/campanha')).toBe('Campanha');
    expect(groupForPath('/login')).toBeNull();
  });

  it('cada seção mostra as suas telas em abas; Resultados tem as próprias', () => {
    expect(sectionTabs('/aprovacoes').map((i) => i.id)).toEqual(['inicio', 'aprovacoes']);
    expect(sectionTabs('/produtos').map((i) => i.id)).toEqual(['campanha', 'produtos']);
    expect(sectionTabs('/').map((i) => i.id)).toEqual(['calendario', 'criar']);
    expect(sectionTabs('/caixa').map((i) => i.id)).toEqual(['leads', 'leads-crm', 'caixa', 'links']);
    expect(sectionTabs('/equipe').map((i) => i.id)).toEqual(['marca', 'negocio', 'instagram', 'equipe', 'custos', 'clientes']);
    for (const path of ['/visao-geral', '/login']) expect(sectionTabs(path)).toEqual([]);
  });
});

describe('partes das telas', () => {
  const href = (id: string) => NAV_PARTS.find((p) => p.id === id)?.href;

  it('os endereços são os que as próprias telas montam', () => {
    for (const [route, target] of Object.entries(LEGACY_ROUTES)) expect(href(route.slice(1))).toBe(campaignHref(target));
    expect(href('pedidos')).toBe(redirectHref('pedir', {}));
    expect(href('roteiros')).toBe(redirectHref('roteiro', {}));
    expect(href('publico')).toBe(resultsHref({ view: 'publico' }));
    expect(href('stories')).toBe(resultsHref({ view: 'publicacoes', kind: 'stories' }));
    expect(href('relatorios')).toBe(resultsHref({ exporting: true }));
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
