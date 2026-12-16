import { describe, expect, it, vi } from 'vitest';
import { readAudience, readOverview, type AccountReadRepo } from '@/lib/publishing/account-read';
import { EMPTY_DAILY, type DailyRow } from '@/lib/publishing/account-insights-types';
import type { AccountRepo, StoredAccount } from '@/lib/publishing/instagram-account';
import { encryptToken } from '@/lib/publishing/token-vault';

const KEY = Buffer.alloc(32, 9);
const TOKEN = 'EAAa-token-nunca-na-resposta-' + 'z'.repeat(40);
const NOW = new Date('2026-12-16T15:00:00Z');

const stored: StoredAccount = { igUserId: 'ig-1', username: 'intercertsolucoes', tokenCifrado: encryptToken(TOKEN, KEY), estado: 'conectada', motivo: null, createdAt: NOW };
const accounts = (found: StoredAccount | null): AccountRepo => ({ find: vi.fn(async () => found), replace: vi.fn(), remove: vi.fn(), markState: vi.fn() });

const row = (day: string): DailyRow => ({ ...EMPTY_DAILY, day, collectedAt: NOW, provisional: false, followersCount: 4612, motivo: null, reach: 10 });
const repo = () => ({
  dailyRows: vi.fn(async () => [row('2026-12-15')]),
  latestAudience: vi.fn(async () => ({
    collectedAt: NOW,
    motivo: null,
    followersCount: 4612,
    ageGender: [{ age: '25-34', gender: 'F' as const, value: 5 }],
    cities: null,
    countries: null,
    engaged: null,
    online: null
  }))
}) satisfies AccountReadRepo;

describe('leitura para as telas', () => {
  it('a visão geral lê só a conta e a empresa do pedido, sem pedir o token', async () => {
    const r = repo();
    const found = accounts(stored);
    const o = await readOverview({ repo: r, accounts: found, workspaceId: 'w1', period: '7d', now: () => NOW });
    expect(found.find).toHaveBeenCalledWith('w1');
    expect(r.dailyRows).toHaveBeenCalledWith('w1', 'ig-1', '2026-12-02', '2026-12-16');
    expect(o.conta).toEqual({ conectada: true, username: 'intercertsolucoes', estado: 'conectada', motivo: null });
    expect(o.reach.total).toBe(10);
  });

  it('nenhuma resposta contém o token nem o texto cifrado (INV-2)', async () => {
    const o = await readOverview({ repo: repo(), accounts: accounts(stored), workspaceId: 'w1', period: '30d', now: () => NOW });
    const a = await readAudience({ repo: repo(), accounts: accounts(stored), workspaceId: 'w1' });
    for (const body of [JSON.stringify(o), JSON.stringify(a)]) {
      expect(body).not.toContain(TOKEN);
      expect(body).not.toContain(stored.tokenCifrado);
      expect(body.toLowerCase()).not.toContain('token');
    }
  });

  it('sem conta conectada, não lê nenhum número', async () => {
    const r = repo();
    const o = await readOverview({ repo: r, accounts: accounts(null), workspaceId: 'w1', period: '7d', now: () => NOW });
    const a = await readAudience({ repo: r, accounts: accounts(null), workspaceId: 'w1' });
    expect(o.conta.conectada).toBe(false);
    expect(a.conta.conectada).toBe(false);
    expect(r.dailyRows).not.toHaveBeenCalled();
    expect(r.latestAudience).not.toHaveBeenCalled();
  });

  it('o estado da conta recusada segue para a tela (INV-6)', async () => {
    const refused: StoredAccount = { ...stored, estado: 'vencida', motivo: 'O token venceu.' };
    const o = await readOverview({ repo: repo(), accounts: accounts(refused), workspaceId: 'w1', period: '7d', now: () => NOW });
    expect(o.conta).toMatchObject({ estado: 'vencida', motivo: 'O token venceu.' });
  });

  it('o público devolve a leitura mais recente', async () => {
    const a = await readAudience({ repo: repo(), accounts: accounts(stored), workspaceId: 'w1' });
    expect(a.seguidores).toBe(4612);
    expect(a.faixas).toHaveLength(1);
  });
});
