import { describe, expect, it } from 'vitest';
import type { TaskState } from './task-types';
import { asBriefing, deriveRequestState, progressLine, summarizeTasks, toRequestView } from './request-view';

const t = (estado: TaskState, agent = 'redator', titulo = 'x') => ({ estado, agent, titulo });

describe('estado do pedido', () => {
  it('todas na fila: planejado', () => {
    expect(deriveRequestState([t('pendente'), t('pendente')], 'planejado')).toBe('planejado');
  });

  it('alguma em andamento: em andamento', () => {
    expect(deriveRequestState([t('em_andamento'), t('pendente')], 'planejado')).toBe('em_andamento');
  });

  it('umas prontas e outras na fila: em andamento (entre uma tarefa e outra)', () => {
    expect(deriveRequestState([t('aguardando_aprovacao'), t('pendente')], 'em_andamento')).toBe('em_andamento');
  });

  it('nada na fila nem em andamento: concluído, mesmo com falha ou esperando o dono', () => {
    expect(deriveRequestState([t('aguardando_aprovacao'), t('falhou')], 'em_andamento')).toBe('concluido');
    expect(deriveRequestState([t('aprovada'), t('recusada')], 'em_andamento')).toBe('concluido');
  });

  it('tarefa refeita volta o pedido concluído para em andamento ou planejado', () => {
    expect(deriveRequestState([t('aguardando_aprovacao'), t('pendente')], 'concluido')).toBe('em_andamento');
    expect(deriveRequestState([t('pendente'), t('pendente')], 'concluido')).toBe('planejado');
  });

  it('cancelado continua cancelado e sem tarefas fica como estava', () => {
    expect(deriveRequestState([t('pendente')], 'cancelado')).toBe('cancelado');
    expect(deriveRequestState([], 'rascunho')).toBe('rascunho');
  });
});

describe('resumo do pedido', () => {
  const tasks = [t('aguardando_aprovacao', 'redator'), t('em_andamento', 'revisor-de-marca'), t('pendente', 'redator'), t('falhou', 'redator')];

  it('conta por estado e por agente', () => {
    const r = summarizeTasks(tasks);
    expect(r.total).toBe(4);
    expect(r.porEstado).toMatchObject({ aguardando_aprovacao: 1, em_andamento: 1, pendente: 1, falhou: 1, aprovada: 0, recusada: 0 });
    expect(r.aguardandoVoce).toBe(1);
    expect(r.trabalhando).toEqual(['revisor-de-marca']);
    expect(r.porAgente.find((a) => a.agent === 'redator')).toMatchObject({ nome: 'Redator', total: 3, entregues: 1, naFila: 1, falhas: 1, emAndamento: 0 });
  });

  it('ignora agente desconhecido no andamento mas conta no total', () => {
    const r = summarizeTasks([{ estado: 'pendente', agent: 'fantasma' }]);
    expect(r.total).toBe(1);
    expect(r.porAgente).toEqual([]);
  });

  it('a frase do que acontece agora', () => {
    expect(progressLine(tasks)).toBe('Revisor de marca está conferindo o texto com a marca.');
    expect(progressLine([t('pendente', 'redator')])).toBe('Na fila: Redator.');
    expect(progressLine([t('aprovada')])).toBe('Tudo entregue.');
    expect(progressLine([])).toBe('Planejando o pedido…');
  });
});

describe('leitura do banco', () => {
  it('o briefing gravado é lido sem confiar nele', () => {
    expect(asBriefing({ objetivo: 'a', tema: 3, formato: 'reel', publico: ' ' })).toEqual({ objetivo: 'a', formato: 'reel' });
    expect(asBriefing(null)).toEqual({ objetivo: '' });
    expect(asBriefing({ objetivo: 'a', formato: 'tv' })).toEqual({ objetivo: 'a' });
  });

  it('a visão do pedido leva o resumo e a data em texto', () => {
    const v = toRequestView({ id: 'p1', titulo: 'T', briefing: { objetivo: 'o' }, estado: 'planejado', createdAt: new Date('2026-12-17T10:00:00Z') }, [t('pendente')]);
    expect(v).toMatchObject({ id: 'p1', estado: 'planejado', createdAt: '2026-12-17T10:00:00.000Z', briefing: { objetivo: 'o' } });
    expect(v.resumo.total).toBe(1);
  });
});
