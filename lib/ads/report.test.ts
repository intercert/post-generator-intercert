// Datas e textos dos anúncios. O caminho completo (Meta simulada) está em app/api/anuncios/route.test.ts.
import { describe, expect, it } from 'vitest';
import { rangeOf, startOfDay } from './report';
import { countText, dayText, moneyText, percentText, roasText } from './view';

describe('rangeOf', () => {
  // 23h30 de 22/12 em São Paulo já é 23/12 em UTC
  const now = new Date('2026-12-23T02:30:00Z');

  it('usa o dia do fuso da conta de anúncios', () => {
    expect(rangeOf('hoje', now, 'America/Sao_Paulo')).toEqual({ desde: '2026-12-22', ate: '2026-12-22' });
    expect(rangeOf('hoje', now, 'Europe/Lisbon')).toEqual({ desde: '2026-12-23', ate: '2026-12-23' });
  });

  it('conta o dia de hoje dentro do período', () => {
    expect(rangeOf('7d', now, 'America/Sao_Paulo')).toEqual({ desde: '2026-12-16', ate: '2026-12-22' });
    expect(rangeOf('90d', now, 'America/Sao_Paulo').desde).toBe('2026-09-24');
  });

  it('fuso desconhecido cai em São Paulo', () => {
    expect(rangeOf('hoje', now, 'Marte/Olympus').ate).toBe('2026-12-22');
  });

  it('startOfDay é a meia-noite do fuso', () => {
    expect(startOfDay(now, 'America/Sao_Paulo').toISOString()).toBe('2026-12-22T03:00:00.000Z');
  });
});

describe('textos da tela', () => {
  it('sem número vira traço, nunca zero', () => {
    expect([countText(null), moneyText(null, 'BRL'), percentText(null), roasText(null)]).toEqual(['—', '—', '—', '—']);
  });

  it('formata em português', () => {
    expect(countText(12345)).toBe('12.345');
    expect(moneyText(1234.5, 'BRL').replace(/\s/g, ' ')).toBe('R$ 1.234,50');
    expect(moneyText(2, 'não-é-moeda')).toBe('não-é-moeda 2,00');
    expect(percentText(1.5)).toBe('1,50%');
    expect(roasText(5)).toBe('5,00x');
    expect(dayText('2026-12-22')).toBe('22/12/2026');
  });
});
