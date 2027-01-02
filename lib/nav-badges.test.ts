import { describe, expect, it } from 'vitest';
import { inboxBadge, navBadge, NO_BADGES } from './nav-badges';

const com = (total: number, ajustes = 0) => ({ calendario: 0, aprovacoes: { total, ajustes } });

describe('inboxBadge', () => {
  it('conta a caixa toda e os pedidos de ajuste do cliente', () => {
    const itens = [{ cliente: { estado: 'ajustes' } }, { cliente: { estado: 'aprovado' } }, {}] as unknown as Parameters<typeof inboxBadge>[0]['itens'];
    expect(inboxBadge({ itens, total: 3 })).toEqual({ total: 3, ajustes: 1 });
  });
});

describe('navBadge', () => {
  it('sem nada esperando não há aviso', () => {
    expect(navBadge('aprovacoes', NO_BADGES)).toBeNull();
    expect(navBadge('calendario', NO_BADGES)).toBeNull();
    expect(navBadge('posts', com(3))).toBeNull();
  });

  it('mostra o contador de Aprovações, com teto', () => {
    expect(navBadge('aprovacoes', com(1))).toEqual({ text: '1', urgent: false, label: '1 item esperando' });
    expect(navBadge('aprovacoes', com(150))?.text).toBe('99+');
  });

  it('destaca quando o cliente pede ajustes', () => {
    expect(navBadge('aprovacoes', com(2, 1))).toEqual({ text: '2', urgent: true, label: '2 itens esperando, o cliente pediu ajustes em 1' });
  });

  it('o Início repete o aviso de Aprovações', () => {
    expect(navBadge('inicio', com(1))).toEqual(navBadge('aprovacoes', com(1)));
  });

  it('o Calendário é só um ponto', () => {
    expect(navBadge('calendario', { ...NO_BADGES, calendario: 2 })).toEqual({ text: null, urgent: true, label: '2 posts pendentes até hoje' });
  });
});
