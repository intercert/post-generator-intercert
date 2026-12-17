import { describe, expect, it } from 'vitest';
import { formatLastActivity, formatMicroUsd, formatRefusal, formatWhen, plural } from '@/lib/agents/team-format';

const NOW = new Date('2026-12-17T15:00:00Z');

describe('team-format', () => {
  it('custo null é "Sem dado"; micro-dólares viram dólares', () => {
    expect(formatMicroUsd(null)).toBe('Sem dado');
    expect(formatMicroUsd(1_500_000)).toBe('US$ 1,50');
    expect(formatMicroUsd(0)).toBe('US$ 0,00');
  });

  it('taxa de recusa null é "Poucos dados"', () => {
    expect(formatRefusal(null)).toBe('Poucos dados');
    expect(formatRefusal(40)).toBe('40,0%');
  });

  it('última atividade em português', () => {
    expect(formatLastActivity(null, NOW)).toBe('Sem atividade');
    expect(formatLastActivity('2026-12-17T14:58:00Z', NOW)).toBe('Agora há pouco');
    expect(formatLastActivity('2026-12-17T14:30:00Z', NOW)).toBe('Há 30 min');
    expect(formatLastActivity('2026-12-17T12:00:00Z', NOW)).toBe('Há 3 h');
    expect(formatLastActivity('2026-12-16T12:00:00Z', NOW)).toBe('Ontem');
    expect(formatLastActivity('2026-12-12T12:00:00Z', NOW)).toBe('Há 5 dias');
  });

  it('data curta no fuso de São Paulo', () => {
    expect(formatWhen('2026-12-16T12:30:00Z')).toBe('16/12, 09:30');
  });

  it('plural', () => {
    expect(plural(1, 'tarefa', 'tarefas')).toBe('1 tarefa');
    expect(plural(0, 'tarefa', 'tarefas')).toBe('0 tarefas');
  });
});
