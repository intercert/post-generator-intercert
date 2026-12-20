import { describe, expect, it } from 'vitest';
import { isAccountRefused } from './use-account-view';
import type { AccountView } from '@/lib/publishing/types';

const conectada = (estado: 'conectada' | 'perto_de_vencer' | 'vencida' | 'revogada'): AccountView => ({
  conectada: true,
  igUserId: '1',
  username: 'conta',
  estado,
  motivo: null,
  conectadaEm: '2026-12-01T00:00:00.000Z'
});

describe('isAccountRefused', () => {
  it('só marca quando a Meta recusou o token (vencido ou revogado)', () => {
    expect(isAccountRefused(conectada('vencida'))).toBe(true);
    expect(isAccountRefused(conectada('revogada'))).toBe(true);
    expect(isAccountRefused(conectada('conectada'))).toBe(false);
    expect(isAccountRefused(conectada('perto_de_vencer'))).toBe(false);
  });

  it('não marca sem conta, carregando ou com falha na leitura', () => {
    expect(isAccountRefused({ conectada: false })).toBe(false);
    expect(isAccountRefused(undefined)).toBe(false);
    expect(isAccountRefused(null)).toBe(false);
  });
});
