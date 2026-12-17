// A decisão do dono sobre uma sugestão, sobre um repositório em memória: aprovar cria só o rascunho no calendário e
// respeita o dia ocupado; recusar não cria nada; uma sugestão decidida não muda de novo. Sem banco, rede nem chave de API.
import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api-error';
import { freeSlot, type CalendarEntry, type Slot } from '@/lib/calendar';
import {
  decideSuggestion,
  entryFromSuggestion,
  parseDecision,
  parseEdit,
  toView,
  type SuggestionEdit,
  type SuggestionRepo,
  type SuggestionRow
} from '@/lib/agents/suggestions';

const WS = 'ws1';

function row(over: Partial<SuggestionRow> = {}): SuggestionRow {
  return {
    id: 's1',
    workspaceId: WS,
    agent: 'estrategista',
    date: '2027-01-05',
    slot: 1,
    tema: 'Assine contratos de qualquer lugar',
    formato: 'carrossel',
    objetivo: 'Mostrar o Bird ID em uso',
    ocasiao: null,
    justificativa: 'Início do ano é quando as equipes renovam contratos.',
    status: 'sugerida',
    batchId: 'rodada-1',
    calendarEntryId: null,
    createdAt: new Date('2026-12-17T12:00:00Z'),
    ...over
  };
}

/** Banco em memória com a mesma unicidade [empresa, data, posição] do esquema. */
function memory(rows: SuggestionRow[], entries: CalendarEntry[] = []) {
  const state = { rows: [...rows], entries: entries.map((e) => ({ ...e, id: `e-${e.date}-${e.slot}`, workspaceId: WS })), posts: 0, published: 0 };
  const repo: SuggestionRepo = {
    async find(workspaceId, id) {
      return state.rows.find((r) => r.id === id && r.workspaceId === workspaceId) ?? null;
    },
    async takenSlots(workspaceId, date) {
      return state.entries.filter((e) => e.workspaceId === workspaceId && e.date === date).map((e) => e.slot);
    },
    async approve(workspaceId, found, entry, edit) {
      if (state.entries.some((e) => e.workspaceId === workspaceId && e.date === entry.date && e.slot === entry.slot)) {
        throw new ApiError('Esse dia acabou de ser ocupado por outro post. Escolha outro dia.', 409);
      }
      const entryId = `e-${entry.date}-${entry.slot}`;
      state.entries.push({ ...entry, id: entryId, workspaceId });
      const updated: SuggestionRow = { ...found, status: 'aprovada', calendarEntryId: entryId, slot: entry.slot, ...(edit ?? {}) };
      state.rows = state.rows.map((r) => (r.id === found.id ? updated : r));
      return { entryId, row: updated };
    },
    async refuse(workspaceId, id) {
      const found = state.rows.find((r) => r.id === id && r.workspaceId === workspaceId)!;
      const updated: SuggestionRow = { ...found, status: 'recusada' };
      state.rows = state.rows.map((r) => (r.id === id ? updated : r));
      return updated;
    }
  };
  return { state, repo };
}

const busy = (date: string, slot: Slot = 1): CalendarEntry => ({ date, slot, ocasioes: ['Já planejado'], objetivo: '', detalhes: '', status: 'pendente' });
const edit = (over: Partial<SuggestionEdit> = {}): SuggestionEdit => ({ tema: 'Tema editado', formato: 'reel', objetivo: 'Novo objetivo', date: '2027-01-12', ...over });

describe('aprovar', () => {
  it('cria a entrada de rascunho (pendente) e liga a sugestão a ela', async () => {
    const { state, repo } = memory([row()]);
    const view = await decideSuggestion(repo, WS, 's1', { acao: 'aprovar' });
    expect(view).toMatchObject({ status: 'aprovada', calendarEntryId: 'e-2027-01-05-1' });
    expect(state.entries).toHaveLength(1);
    expect(state.entries[0]).toMatchObject({ date: '2027-01-05', slot: 1, status: 'pendente', objetivo: 'Mostrar o Bird ID em uso', ocasioes: ['Assine contratos de qualquer lugar'] });
    expect(state.entries[0].detalhes).toContain('Formato sugerido: Carrossel');
    expect(state.entries[0].detalhes).toContain('Início do ano');
    // AD-8: só calendário; nenhum post, nenhuma publicação
    expect(state.posts).toBe(0);
    expect(state.published).toBe(0);
  });

  it('a data comemorativa vai junto, sem repetir o tema', () => {
    const base = row({ ocasiao: 'Dia do Contador' });
    expect(entryFromSuggestion(base, base.date, 1).ocasioes).toEqual(['Assine contratos de qualquer lugar', 'Dia do Contador']);
    const same = row({ ocasiao: 'ASSINE contratos de qualquer lugar' });
    expect(entryFromSuggestion(same, same.date, 1).ocasioes).toEqual(['Assine contratos de qualquer lugar']);
  });

  it('com edição, o rascunho leva o que o dono escreveu e a nova data', async () => {
    const { state, repo } = memory([row()]);
    const view = await decideSuggestion(repo, WS, 's1', { acao: 'aprovar', edicao: edit() });
    expect(view).toMatchObject({ status: 'aprovada', tema: 'Tema editado', formato: 'reel', date: '2027-01-12' });
    expect(state.entries[0]).toMatchObject({ date: '2027-01-12', objetivo: 'Novo objetivo', ocasioes: ['Tema editado'] });
    expect(state.entries[0].detalhes).toContain('Formato sugerido: Reel');
  });

  it('dia com um post usa a 2ª posição; dia cheio devolve 409 e nada muda', async () => {
    const one = memory([row()], [busy('2027-01-05', 1)]);
    await decideSuggestion(one.repo, WS, 's1', { acao: 'aprovar' });
    expect(one.state.entries.map((e) => e.slot).sort()).toEqual([1, 2]);

    const full = memory([row()], [busy('2027-01-05', 1), busy('2027-01-05', 2)]);
    const error = await decideSuggestion(full.repo, WS, 's1', { acao: 'aprovar' }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(409);
    expect((error as ApiError).message).toContain('5 de janeiro já tem 2 posts');
    expect(full.state.entries).toHaveLength(2);
    expect(full.state.rows[0].status).toBe('sugerida');
    expect(freeSlot(full.state.entries.map((e) => e.slot))).toBeNull();
  });

  it('a edição para um dia cheio também é recusada, e o dia original continua livre para tentar de novo', async () => {
    const { state, repo } = memory([row()], [busy('2027-01-12', 1), busy('2027-01-12', 2)]);
    await expect(decideSuggestion(repo, WS, 's1', { acao: 'aprovar', edicao: edit() })).rejects.toMatchObject({ status: 409 });
    expect(state.rows[0]).toMatchObject({ status: 'sugerida', date: '2027-01-05' });
    await decideSuggestion(repo, WS, 's1', { acao: 'aprovar', edicao: edit({ date: '2027-01-13' }) });
    expect(state.entries.some((e) => e.date === '2027-01-13')).toBe(true);
  });

  it('se o dia for tomado entre a conferência e a gravação, o repositório devolve 409', async () => {
    const { state, repo } = memory([row()]);
    const racing: SuggestionRepo = { ...repo, takenSlots: async () => [] };
    state.entries.push({ ...busy('2027-01-05', 1), id: 'x', workspaceId: WS });
    await expect(decideSuggestion(racing, WS, 's1', { acao: 'aprovar' })).rejects.toMatchObject({ status: 409 });
  });

  it('não aprova duas vezes nem uma já recusada', async () => {
    const { state, repo } = memory([row(), row({ id: 's2', status: 'recusada' })]);
    await decideSuggestion(repo, WS, 's1', { acao: 'aprovar' });
    await expect(decideSuggestion(repo, WS, 's1', { acao: 'aprovar' })).rejects.toThrow('já foi aprovada');
    await expect(decideSuggestion(repo, WS, 's2', { acao: 'aprovar' })).rejects.toThrow('já foi recusada');
    expect(state.entries).toHaveLength(1);
  });

  it('sugestão de outra empresa ou que não existe é 404', async () => {
    const { repo } = memory([row({ workspaceId: 'outra' })]);
    await expect(decideSuggestion(repo, WS, 's1', { acao: 'aprovar' })).rejects.toMatchObject({ status: 404 });
    await expect(decideSuggestion(repo, WS, 'nao-existe', { acao: 'recusar' })).rejects.toMatchObject({ status: 404 });
  });
});

describe('recusar', () => {
  it('marca como recusada e não cria nada no calendário', async () => {
    const { state, repo } = memory([row()]);
    const view = await decideSuggestion(repo, WS, 's1', { acao: 'recusar' });
    expect(view.status).toBe('recusada');
    expect(view.calendarEntryId).toBeNull();
    expect(state.entries).toHaveLength(0);
  });
});

describe('corpo do pedido', () => {
  it('lê a ação e a edição, e recusa o que não vale', () => {
    expect(parseDecision({ acao: 'recusar' })).toEqual({ acao: 'recusar' });
    expect(parseDecision({ acao: 'aprovar' })).toEqual({ acao: 'aprovar' });
    expect(parseDecision({ acao: 'aprovar', edicao: { tema: ' Meu  tema ', formato: 'Reels', objetivo: 'x', date: '2027-01-12' } })).toEqual({
      acao: 'aprovar',
      edicao: { tema: 'Meu tema', formato: 'reel', objetivo: 'x', date: '2027-01-12' }
    });
    for (const bad of [{}, { acao: 'publicar' }, { acao: 'agendar' }, { acao: 'aprovar', edicao: 'texto' }]) expect(() => parseDecision(bad)).toThrow(ApiError);
  });

  it('a edição precisa de tema, objetivo, formato e data válidos', () => {
    const ok = { tema: 't', formato: 'feed', objetivo: 'o', date: '2027-01-12' };
    expect(parseEdit(ok)).toMatchObject({ tema: 't' });
    for (const bad of [{ ...ok, tema: ' ' }, { ...ok, objetivo: '' }, { ...ok, formato: 'podcast' }, { ...ok, date: '2027-02-30' }, { ...ok, date: undefined }]) {
      expect(() => parseEdit(bad)).toThrow(ApiError);
    }
  });
});

describe('o que a tela recebe', () => {
  it('só os campos da sugestão, com a data em texto', () => {
    const view = toView({ ...row(), apiKey: 'sk-SEGREDO', workspaceId: WS } as SuggestionRow);
    expect(Object.keys(view).sort()).toEqual(['batchId', 'calendarEntryId', 'createdAt', 'date', 'formato', 'id', 'justificativa', 'objetivo', 'ocasiao', 'slot', 'status', 'tema']);
    expect(JSON.stringify(view)).not.toContain('SEGREDO');
    expect(JSON.stringify(view)).not.toContain(WS);
    expect(view.createdAt).toBe('2026-12-17T12:00:00.000Z');
  });
});
