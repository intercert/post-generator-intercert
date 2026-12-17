// Como o plano de publicação aparece na caixa de Aprovações.
import { describe, expect, it } from 'vitest';
import { taskToItem, type TaskRow } from './inbox';
import { planSummary, presentPublication } from './publication-view';

const PLAN = { date: '2026-12-18', slot: 1, quando: '2026-12-18T12:00:00-03:00', motivo: 'Sem histórico suficiente da conta para achar o melhor horário, então usei o horário padrão das 12h.' };

const row = (over: Partial<TaskRow> = {}): TaskRow => ({
  id: 'p1',
  workspaceId: 'ws1',
  requestId: null,
  agent: 'gerente-de-publicacao',
  kind: 'publicacao',
  titulo: 'Publicar o post de 18 de dezembro',
  output: PLAN,
  estado: 'aguardando_aprovacao',
  nota: null,
  decididaEm: null,
  createdAt: new Date('2026-12-17T10:00:00Z'),
  ...over
});

describe('presentPublication', () => {
  it('o resumo diz quando e por quê, em até 140 caracteres', () => {
    const view = presentPublication('x', PLAN);
    expect(view.resumo.startsWith('Publicar em 18/12 às 12h — Sem histórico suficiente')).toBe(true);
    expect(view.resumo.length).toBeLessThanOrEqual(140);
    expect(planSummary('2026-12-18T12:00:00-03:00', '')).toBe('Publicar em 18/12 às 12h');
  });

  it('mostra post, horário e motivo, e deixa mudar só o horário (em hora de São Paulo)', () => {
    const view = presentPublication('x', PLAN);
    expect(view.conteudo.campos).toEqual([
      { rotulo: 'Post', valor: '18 de dezembro de 2026' },
      { rotulo: 'Publicar em', valor: '18/12 às 12h' },
      { rotulo: 'Por quê', valor: PLAN.motivo }
    ]);
    expect(view.editavel).toEqual({ tipo: 'publicacao', valores: { quando: '2026-12-18T12:00' } });
    expect(view.href).toBeNull();
  });

  it('o segundo post do dia aparece como tal', () => {
    expect(presentPublication('x', { ...PLAN, slot: 2 }).conteudo.campos[0].valor).toBe('18 de dezembro de 2026 (2º do dia)');
  });

  it('plano ilegível vira só o título, sem erro', () => {
    for (const bad of [null, {}, 'texto', { date: 'x' }]) {
      expect(presentPublication('Publicar o post', bad)).toMatchObject({ resumo: 'Publicar o post', editavel: null, conteudo: { campos: [] } });
    }
  });

  it('a caixa mostra a tarefa com o agente, o tipo e o resumo do plano', () => {
    const item = taskToItem(row());
    expect(item).toMatchObject({ id: 'tarefa:p1', agente: 'gerente-de-publicacao', agenteNome: 'Gerente de publicação', tipo: 'publicacao', tipoRotulo: 'Publicação' });
    expect(item?.resumo).toContain('Publicar em 18/12 às 12h');
    expect(item?.editavel?.tipo).toBe('publicacao');
  });
});
