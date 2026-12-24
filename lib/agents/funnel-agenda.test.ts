// Testes da agenda do funil no Calendário: sem banco, sem rede e sem relógio (o `hoje` é sempre injetado).
import { describe, expect, it } from 'vitest';
import { memoryFunnelRepo } from '@/lib/agents/funnel-repo';
import { SAMPLE_FUNNEL } from '@/lib/agents/funnel-sample';
import { addDays, agendaDoMes, isMonthKey, loadAgenda, parseStart, pieceDate, setFunnelStart } from '@/lib/agents/funnel-agenda';
import type { FunnelPieceView, FunnelState, FunnelView } from '@/lib/agents/funnel-types';

const piece = (over: Partial<FunnelPieceView> & { id: string }): FunnelPieceView => ({
  ordem: 0,
  etapa: 'atracao',
  tipo: 'feed',
  titulo: 'Post',
  tema: 'Tema',
  cta: 'Saiba mais',
  dia: 1,
  texto: null,
  requestId: null,
  postDate: null,
  postSlot: null,
  ...over
});

const funnel = (over: Partial<FunnelView> = {}): FunnelView => ({ ...SAMPLE_FUNNEL, estado: 'aprovado', inicio: '2026-12-10', ...over });

describe('datas do funil', () => {
  it('o dia N cai em início + (N − 1)', () => {
    expect(pieceDate('2026-12-10', 1)).toBe('2026-12-10');
    expect(pieceDate('2026-12-10', 2)).toBe('2026-12-11');
    expect(pieceDate('2026-12-10', 30)).toBe('2027-01-08');
  });

  it('vira o mês, o ano e o fevereiro bissexto', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-01-31', 30)).toBe('2026-03-02');
  });

  it('dia ou início que não servem dão vazio', () => {
    expect(pieceDate('2026-12-10', 0)).toBe('');
    expect(pieceDate('2026-12-10', -3)).toBe('');
    expect(pieceDate('2026-12-10', 1.5)).toBe('');
    expect(pieceDate('2026-02-30', 1)).toBe('');
    expect(pieceDate('não é data', 1)).toBe('');
  });

  it('mês válido é AAAA-MM com mês de 01 a 12', () => {
    expect(isMonthKey('2026-12')).toBe(true);
    expect(isMonthKey('2026-13')).toBe(false);
    expect(isMonthKey('2026-00')).toBe(false);
    expect(isMonthKey('2026-1')).toBe(false);
    expect(isMonthKey('2026-12-01')).toBe(false);
    expect(isMonthKey(undefined)).toBe(false);
  });
});

describe('agendaDoMes', () => {
  const pecas = [piece({ id: 'a', dia: 1 }), piece({ id: 'b', dia: 22, tipo: 'reel' }), piece({ id: 'c', dia: 23 })];

  it('põe cada peça no seu dia e devolve só as do mês pedido (a virada de mês divide o funil)', () => {
    const f = funnel({ inicio: '2026-12-10', pecas });
    const dez = agendaDoMes([f], '2026-12', '2026-12-01');
    expect(dez.itens.map((i) => [i.pieceId, i.date])).toEqual([['a', '2026-12-10'], ['b', '2026-12-31']]);
    const jan = agendaDoMes([f], '2027-01', '2026-12-01');
    expect(jan.itens.map((i) => [i.pieceId, i.date])).toEqual([['c', '2027-01-01']]);
  });

  it('traz funil, etapa, tipo, título, CTA e o dia da peça', () => {
    const [item] = agendaDoMes([funnel({ pecas: [piece({ id: 'a', etapa: 'decisao', tipo: 'carrossel', titulo: 'Título', cta: 'Chame no direct', dia: 3 })] })], '2026-12', '2026-12-01').itens;
    expect(item).toMatchObject({ funnelId: 'fun_exemplo', funnelTitulo: SAMPLE_FUNNEL.titulo, etapa: 'decisao', tipo: 'carrossel', titulo: 'Título', cta: 'Chame no direct', dia: 3, date: '2026-12-12' });
  });

  it('mês sem peças devolve a lista vazia', () => {
    const r = agendaDoMes([funnel({ pecas })], '2026-06', '2026-12-17');
    expect(r).toEqual({ itens: [], semInicio: [] });
  });

  it('mês inválido devolve vazio, sem lançar', () => {
    expect(agendaDoMes([funnel({ pecas })], 'dezembro', '2026-12-17')).toEqual({ itens: [], semInicio: [] });
  });

  it('ordena por dia, e no mesmo dia pela ordem das peças e dos funis', () => {
    const a = funnel({ id: 'fa', inicio: '2026-12-05', pecas: [piece({ id: 'a2', dia: 6 }), piece({ id: 'a1', dia: 1 })] });
    const b = funnel({ id: 'fb', inicio: '2026-12-10', pecas: [piece({ id: 'b1', dia: 1 })] });
    const ids = agendaDoMes([a, b], '2026-12', '2026-12-01').itens.map((i) => i.pieceId);
    expect(ids).toEqual(['a1', 'a2', 'b1']);
  });

  it('marca enviada à agência e post ligado, sem inventar atraso', () => {
    const f = funnel({ pecas: [piece({ id: 'a', dia: 1, requestId: 'ped_1', postDate: '2026-12-10', postSlot: 2 }), piece({ id: 'b', dia: 2 })] });
    const [a, b] = agendaDoMes([f], '2026-12', '2026-12-01').itens;
    expect(a).toMatchObject({ enviada: true, ligado: true, postDate: '2026-12-10', postSlot: 2, atrasado: false });
    expect(b).toMatchObject({ enviada: false, ligado: false, postDate: null, postSlot: null, atrasado: false });
  });

  describe('atraso', () => {
    const f = funnel({ inicio: '2026-12-10', pecas: [piece({ id: 'passou', dia: 1 }), piece({ id: 'hoje', dia: 3 }), piece({ id: 'depois', dia: 5 }), piece({ id: 'ligada', dia: 2, postDate: '2026-12-11', postSlot: 1 })] });
    const atrasados = (hoje: string) => agendaDoMes([f], '2026-12', hoje).itens.filter((i) => i.atrasado).map((i) => i.pieceId);

    it('o dia que já passou sem post ligado está atrasado; hoje e o futuro não', () => {
      expect(atrasados('2026-12-12')).toEqual(['passou']);
    });

    it('o próprio dia não é atraso, e o dia seguinte é', () => {
      expect(atrasados('2026-12-10')).toEqual([]);
      expect(atrasados('2026-12-11')).toEqual(['passou']);
    });

    it('peça com post ligado nunca está atrasada, mesmo no passado', () => {
      expect(atrasados('2027-03-01')).not.toContain('ligada');
    });

    it('sem um hoje válido ninguém fica atrasado', () => {
      expect(atrasados('')).toEqual([]);
      expect(atrasados('ontem')).toEqual([]);
    });

    it('isca, mensagem e página de captura não viram post: não ficam atrasadas', () => {
      const apoio = funnel({ pecas: [piece({ id: 'i', tipo: 'isca', dia: 1 }), piece({ id: 'm', tipo: 'mensagem', dia: 1 }), piece({ id: 'p', tipo: 'pagina', dia: 1 }), piece({ id: 's', tipo: 'story', dia: 1 })] });
      const r = agendaDoMes([apoio], '2026-12', '2026-12-20').itens;
      expect(r.filter((i) => i.atrasado).map((i) => i.pieceId)).toEqual(['s']);
    });
  });

  describe('quais funis entram', () => {
    const estados: FunnelState[] = ['rascunho', 'aprovado', 'arquivado'];
    it('só o funil aprovado aparece, nos itens e na lista sem início', () => {
      for (const estado of estados) {
        const comInicio = agendaDoMes([funnel({ estado, pecas })], '2026-12', '2026-12-01');
        expect(comInicio.itens.length > 0).toBe(estado === 'aprovado');
        const semInicio = agendaDoMes([funnel({ estado, inicio: null, pecas })], '2026-12', '2026-12-01');
        expect(semInicio.semInicio.length).toBe(estado === 'aprovado' ? 1 : 0);
        expect(semInicio.itens).toEqual([]);
      }
    });

    it('funil aprovado sem início fica fora do calendário e vai para "Defina quando começa"', () => {
      const r = agendaDoMes([funnel({ id: 'x', titulo: 'Sem data', inicio: null, pecas }), funnel({ id: 'y', pecas })], '2026-12', '2026-12-01');
      expect(r.semInicio).toEqual([{ id: 'x', titulo: 'Sem data' }]);
      expect(r.itens.every((i) => i.funnelId === 'y')).toBe(true);
    });

    it('início ilegível no banco conta como sem início', () => {
      const r = agendaDoMes([funnel({ id: 'z', inicio: '2026-02-30', pecas })], '2026-12', '2026-12-01');
      expect(r.itens).toEqual([]);
      expect(r.semInicio.map((s) => s.id)).toEqual(['z']);
    });

    it('a lista sem início aparece em qualquer mês pedido', () => {
      const f = funnel({ inicio: null });
      expect(agendaDoMes([f], '2030-01', '2026-12-01').semInicio).toHaveLength(1);
    });

    it('peça com dia que não serve (zero, negativo) é ignorada em vez de cair em outro dia', () => {
      const r = agendaDoMes([funnel({ pecas: [piece({ id: 'z', dia: 0 }), piece({ id: 'n', dia: -2 })] })], '2026-12', '2026-12-01');
      expect(r.itens).toEqual([]);
    });
  });
});

describe('loadAgenda (repositório)', () => {
  async function seed(repo: ReturnType<typeof memoryFunnelRepo>, ws: string, estado: FunnelState, inicio: string | null) {
    const created = await repo.create(ws, { titulo: `Funil ${ws} ${estado}`, briefing: SAMPLE_FUNNEL.briefing, resumo: '', etapas: SAMPLE_FUNNEL.etapas, pecas: SAMPLE_FUNNEL.pecas });
    await repo.updateMeta(ws, created.id, { estado });
    if (inicio) await repo.setStart(ws, created.id, inicio);
    return created.id;
  }

  it('lê só os funis aprovados da empresa (INV-3): o de outra empresa nunca aparece', async () => {
    const repo = memoryFunnelRepo();
    const minha = await seed(repo, 'ws-a', 'aprovado', '2026-12-01');
    await seed(repo, 'ws-a', 'rascunho', '2026-12-01');
    await seed(repo, 'ws-a', 'arquivado', '2026-12-01');
    const semInicio = await seed(repo, 'ws-a', 'aprovado', null);
    const outra = await seed(repo, 'ws-b', 'aprovado', '2026-12-01');

    const r = await loadAgenda(repo, 'ws-a', '2026-12', '2026-12-17');
    expect(r.itens.length).toBeGreaterThan(0);
    expect(new Set(r.itens.map((i) => i.funnelId))).toEqual(new Set([minha]));
    expect(r.semInicio.map((s) => s.id)).toEqual([semInicio]);
    expect(JSON.stringify(r)).not.toContain(outra);
  });

  it('usa o início gravado: peça de dia 2 cai em 2026-12-02 quando o funil começa em 2026-12-01', async () => {
    const repo = memoryFunnelRepo();
    await seed(repo, 'ws-a', 'aprovado', '2026-12-01');
    const r = await loadAgenda(repo, 'ws-a', '2026-12', '2026-12-17');
    expect(r.itens.find((i) => i.dia === 2)?.date).toBe('2026-12-02');
    // dia 2 já passou em 17/12 e não tem post ligado
    expect(r.itens.find((i) => i.dia === 2)?.atrasado).toBe(true);
  });
});

describe('parseStart e setFunnelStart', () => {
  it('aceita um dia válido ou nulo; recusa o resto com mensagem em português', () => {
    expect(parseStart('2026-12-10')).toBe('2026-12-10');
    expect(parseStart(null)).toBeNull();
    for (const bad of ['2026-02-30', '10/12/2026', '', '0202-12-10', '20260-12-10', '2101-01-01', 123, undefined, {}]) {
      expect(() => parseStart(bad), String(bad)).toThrow(/dia de início|ano entre/);
    }
  });

  it('grava o início, limpa com nulo e só mexe no início', async () => {
    const repo = memoryFunnelRepo();
    const f = await repo.create('ws-a', { titulo: 'F', briefing: SAMPLE_FUNNEL.briefing, resumo: '', etapas: SAMPLE_FUNNEL.etapas, pecas: SAMPLE_FUNNEL.pecas });
    const set = await setFunnelStart(repo, 'ws-a', f.id, '2026-12-10');
    expect(set.inicio).toBe('2026-12-10');
    expect(set.pecas.every((p) => p.requestId === null && p.postDate === null)).toBe(true);
    expect((await setFunnelStart(repo, 'ws-a', f.id, null)).inicio).toBeNull();
  });

  it('funil de outra empresa, inexistente ou com id estranho: 404 (INV-3), e nada muda', async () => {
    const repo = memoryFunnelRepo();
    const f = await repo.create('ws-a', { titulo: 'F', briefing: SAMPLE_FUNNEL.briefing, resumo: '', etapas: SAMPLE_FUNNEL.etapas, pecas: SAMPLE_FUNNEL.pecas });
    for (const id of [f.id, 'nao_existe', '../x', 7]) {
      const ws = id === f.id ? 'ws-b' : 'ws-a';
      await expect(setFunnelStart(repo, ws, id, '2026-12-10')).rejects.toMatchObject({ status: 404 });
    }
    expect((await repo.find('ws-a', f.id))?.inicio).toBeNull();
  });

  it('funil arquivado: 409; rascunho e aprovado aceitam', async () => {
    const repo = memoryFunnelRepo();
    const f = await repo.create('ws-a', { titulo: 'F', briefing: SAMPLE_FUNNEL.briefing, resumo: '', etapas: SAMPLE_FUNNEL.etapas, pecas: SAMPLE_FUNNEL.pecas });
    await expect(setFunnelStart(repo, 'ws-a', f.id, '2026-12-10')).resolves.toMatchObject({ estado: 'rascunho' });
    await repo.updateMeta('ws-a', f.id, { estado: 'aprovado' });
    await expect(setFunnelStart(repo, 'ws-a', f.id, '2026-12-11')).resolves.toMatchObject({ inicio: '2026-12-11' });
    await repo.updateMeta('ws-a', f.id, { estado: 'arquivado' });
    await expect(setFunnelStart(repo, 'ws-a', f.id, '2026-12-12')).rejects.toMatchObject({ status: 409 });
    expect((await repo.find('ws-a', f.id))?.inicio).toBe('2026-12-11');
  });

  it('data inválida é 400 antes de tocar no repositório', async () => {
    const repo = memoryFunnelRepo();
    const f = await repo.create('ws-a', { titulo: 'F', briefing: SAMPLE_FUNNEL.briefing, resumo: '', etapas: SAMPLE_FUNNEL.etapas, pecas: SAMPLE_FUNNEL.pecas });
    await expect(setFunnelStart(repo, 'ws-a', f.id, '2026-02-30')).rejects.toMatchObject({ status: 400 });
  });
});
