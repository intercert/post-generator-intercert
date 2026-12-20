import { describe, expect, it } from 'vitest';
import { deskOf } from './office';
import type { AgentCard } from './team-view';

const now = new Date('2026-12-20T12:00:00.000Z');
const agent = (patch: { running?: number; last?: string | null } = {}) =>
  ({ id: 'redator', nome: 'Redator', tasks: { em_andamento: patch.running ?? 0 }, lastActivityAt: patch.last ?? null }) as unknown as AgentCard;

describe('mesa do escritório', () => {
  it('o que espera o dono vem antes do que está em andamento', () => {
    expect(deskOf(agent({ running: 2 }), [{ agente: 'redator' }, { agente: 'analista' }], now)).toMatchObject({ estado: 'esperando', frase: '1 item esperando você' });
    expect(deskOf(agent({ running: 2 }), [], now)).toMatchObject({ estado: 'trabalhando', frase: '2 tarefas em andamento' });
  });

  it('atividade antiga ou nenhuma deixa a mesa apagada', () => {
    expect(deskOf(agent({ last: '2026-12-18T12:00:00.000Z' }), [], now).estado).toBe('parado');
    expect(deskOf(agent(), [], now).estado).toBe('parado');
    expect(deskOf(agent({ last: '2026-12-20T10:00:00.000Z' }), [], now).estado).toBe('trabalhando');
  });
});
