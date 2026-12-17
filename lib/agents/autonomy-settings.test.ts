import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-error';
import { ALWAYS_ASK_KINDS, FIXED_RULE_TEXT, autonomyResponse, buildAutonomy, loadAutonomy, parseAutonomyUpdate, saveAutonomy, type SettingRepo, type SettingRow } from './autonomy-settings';
import { needsApproval } from './autonomy';
import { AGENT_IDS, ROSTER } from './roster';

// Elenco de teste: o Analista é só um "agente que ainda não trabalha" aqui. Os agentes reais já trabalham, e os testes não
// podem depender de um deles estar "em breve".
vi.mock('@/lib/agents/roster', async (importOriginal) => {
  const { rosterWithComingSoon } = await import('@/lib/agents/roster-test-helpers');
  return rosterWithComingSoon(await importOriginal<typeof import('@/lib/agents/roster')>(), 'analista');
});

describe('buildAutonomy', () => {
  it('sem linha: "sempre me pergunte", ativo e marcado como padrão, para o elenco todo', () => {
    const list = buildAutonomy([]);
    expect(list.map((a) => a.agente)).toEqual([...AGENT_IDS]);
    for (const a of list) expect(a).toMatchObject({ autonomia: 'sempre_pedir', autonomiaRotulo: 'Sempre me pergunte', ativo: true, padrao: true });
  });

  it('usa a linha gravada; valor desconhecido cai no mais cauteloso', () => {
    const list = buildAutonomy([
      { agent: 'redator', autonomia: 'pedir_so_o_importante', ativo: false },
      { agent: 'analista', autonomia: 'qualquer coisa', ativo: true }
    ]);
    expect(list.find((a) => a.agente === 'redator')).toMatchObject({ autonomia: 'pedir_so_o_importante', ativo: false, padrao: false });
    expect(list.find((a) => a.agente === 'analista')?.autonomia).toBe('sempre_pedir');
  });

  it('só quem já trabalha é configurável; os "em breve" ficam desabilitados', () => {
    for (const a of buildAutonomy([])) expect(a.configuravel).toBe(ROSTER.find((r) => r.id === a.agente)!.situacao === 'ativo');
    expect(buildAutonomy([]).find((a) => a.agente === 'analista')?.configuravel).toBe(false);
    expect(buildAutonomy([]).find((a) => a.agente === 'estrategista')?.configuravel).toBe(true);
  });
});

describe('regra fixa', () => {
  it('post, pauta, arte, publicação e funil esperam o dono em qualquer nível, e vem de needsApproval', () => {
    expect([...ALWAYS_ASK_KINDS].sort()).toEqual(['arte', 'funil', 'pauta', 'post', 'publicacao']);
    for (const k of ALWAYS_ASK_KINDS) expect(needsApproval('pedir_so_o_importante', k)).toBe(true);
    expect(FIXED_RULE_TEXT).toMatch(/^Pauta, post, arte, publicação e funil sempre esperam a sua decisão/);
  });

  it('a resposta traz a regra como informação e só dois níveis de escolha', () => {
    const r = autonomyResponse([]);
    expect(r.regraFixa.tipos.sort()).toEqual(['arte', 'funil', 'pauta', 'post', 'publicacao']);
    expect(r.niveis.map((n) => n.id)).toEqual(['sempre_pedir', 'pedir_so_o_importante']);
  });
});

describe('parseAutonomyUpdate', () => {
  it('aceita nível, ativo ou os dois, de um agente que trabalha', () => {
    expect(parseAutonomyUpdate({ agente: 'redator', autonomia: 'pedir_so_o_importante' })).toEqual({ agent: 'redator', autonomia: 'pedir_so_o_importante' });
    expect(parseAutonomyUpdate({ agente: 'redator', ativo: false })).toEqual({ agent: 'redator', ativo: false });
    expect(parseAutonomyUpdate({ agente: 'revisor-de-marca', autonomia: 'sempre_pedir', ativo: true })).toEqual({ agent: 'revisor-de-marca', autonomia: 'sempre_pedir', ativo: true });
  });

  it('recusa valor fora da lista em vez de gravar o padrão em silêncio', () => {
    const status = (b: Record<string, unknown>) => {
      try {
        parseAutonomyUpdate(b);
      } catch (e) {
        return (e as ApiError).status;
      }
      return 200;
    };
    expect(status({ agente: 'fantasma', autonomia: 'sempre_pedir' })).toBe(400);
    expect(status({ agente: 'redator', autonomia: 'tudo_sozinho' })).toBe(400);
    expect(status({ agente: 'redator', autonomia: 1 })).toBe(400);
    expect(status({ agente: 'redator', ativo: 'sim' })).toBe(400);
    expect(status({ agente: 'redator' })).toBe(400);
    expect(status({ autonomia: 'sempre_pedir' })).toBe(400);
  });

  it('agente "em breve" não se configura: 409', () => {
    expect(() => parseAutonomyUpdate({ agente: 'analista', autonomia: 'sempre_pedir' })).toThrow(expect.objectContaining({ status: 409 }));
  });
});

describe('saveAutonomy', () => {
  function repo() {
    const rows: SettingRow[] = [];
    const r: SettingRepo = {
      async list() {
        return rows;
      },
      async upsert(_ws, agent, data) {
        const found = rows.find((x) => x.agent === agent);
        if (found) return Object.assign(found, data);
        const created: SettingRow = { agent, autonomia: data.autonomia ?? 'sempre_pedir', ativo: data.ativo ?? true };
        rows.push(created);
        return created;
      }
    };
    return { rows, r };
  }

  it('grava e devolve a lista nova; mudar só um campo mantém o outro', async () => {
    const { r } = repo();
    await saveAutonomy(r, 'ws1', { agent: 'redator', autonomia: 'pedir_so_o_importante' });
    const out = await saveAutonomy(r, 'ws1', { agent: 'redator', ativo: false });
    expect(out.agentes.find((a) => a.agente === 'redator')).toMatchObject({ autonomia: 'pedir_so_o_importante', ativo: false, padrao: false });
    expect((await loadAutonomy(r, 'ws1')).agentes.find((a) => a.agente === 'estrategista')?.padrao).toBe(true);
  });
});
