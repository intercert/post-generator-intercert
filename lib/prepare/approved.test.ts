import { describe, expect, it } from 'vitest';
import { approvedDays } from './approved';

describe('approvedDays', () => {
  it('devolve o dia e a posição de cada sugestão aprovada', () => {
    expect(
      approvedDays([
        { id: 'sugestao:a', ok: true, estado: 'aprovada', href: '/?data=2027-01-05&pos=1' },
        { id: 'sugestao:b', estado: 'aprovada', href: '/?data=2027-01-07&pos=2' }
      ])
    ).toEqual([
      { date: '2027-01-05', slot: 1 },
      { date: '2027-01-07', slot: 2 }
    ]);
  });

  it('ignora recusa, falha do lote, tarefa de agente e resultado sem endereço', () => {
    expect(
      approvedDays([
        { id: 'sugestao:a', estado: 'recusada', href: null },
        { id: 'sugestao:b', ok: false },
        { id: 'tarefa:c', estado: 'aprovada', href: '/?data=2027-01-05&pos=1' },
        { id: 'sugestao:d', estado: 'aprovada', href: null }
      ])
    ).toEqual([]);
  });
});
