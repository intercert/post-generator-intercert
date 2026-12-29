import { describe, expect, it, vi } from 'vitest';
import { formatOfEntry, prepareEntry, type PrepareDeps } from './prepare-entry';

const deps = (): PrepareDeps => ({ hasPost: vi.fn(async () => true), generate: vi.fn(), markGenerated: vi.fn(async () => null), requestPlan: vi.fn(async () => '05/01 às 12h') });
const entry = (formato: string) => ({ date: '2027-01-05', slot: 1 as const, status: 'pendente' as const, detalhes: `Sugestão do Estrategista. Formato sugerido: ${formato}. Porque sim.` });

describe('formato da pauta ao preparar', () => {
  it('lê o formato anotado; sem anotação é feed', () => {
    expect(formatOfEntry(entry('Story'))).toBe('story');
    expect(formatOfEntry({ detalhes: '' })).toBe('feed');
  });

  it('reel não gera nem agenda', async () => {
    const d = deps();
    expect((await prepareEntry(d, entry('Reel'))).href).toBe('/?modo=roteiro');
    expect(d.generate).not.toHaveBeenCalled();
    expect(d.requestPlan).not.toHaveBeenCalled();
  });

  it('story e carrossel não pedem horário', async () => {
    for (const formato of ['Story', 'Carrossel']) {
      const d = deps();
      await prepareEntry(d, entry(formato));
      expect(d.requestPlan).not.toHaveBeenCalled();
    }
  });
});
