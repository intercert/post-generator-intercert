import { describe, expect, it } from 'vitest';
import { leadOf, memoryLeadRepo } from './lead-repo';

const input = { nome: 'Maria', origem: 'manual' as const };

describe('repositório de leads em memória', () => {
  it('nunca mostra, muda nem apaga o lead de outra empresa (INV-3)', async () => {
    const repo = memoryLeadRepo();
    const lead = await repo.create('a', input);
    expect(await repo.find('b', lead.id)).toBeNull();
    expect(await repo.list('b')).toEqual([]);
    expect(await repo.update('b', lead.id, { estagio: 'ganho' })).toBeNull();
    expect(await repo.remove('b', lead.id)).toBe(false);
    expect((await repo.find('a', lead.id))?.estagio).toBe('novo');
  });

  it('filtra por estágio e funil, muda só o que veio e limpa com nulo', async () => {
    const repo = memoryLeadRepo();
    const a = await repo.create('a', { ...input, funnelId: 'f1', notas: 'ligar' });
    await repo.create('a', { nome: 'João', origem: 'funil', funnelId: 'f2' });
    await repo.update('a', a.id, { estagio: 'conversando', notas: null });
    expect((await repo.list('a', { estagio: 'conversando' })).map((l) => l.nome)).toEqual(['Maria']);
    expect((await repo.list('a', { funnelId: 'f2' })).map((l) => l.nome)).toEqual(['João']);
    expect((await repo.find('a', a.id))?.notas).toBeNull();
  });
});

describe('leitura do que está gravado', () => {
  it('dá padrão a origem e estágio desconhecidos', () => {
    const row = { id: '1', nome: 'x', contato: null, origem: 'zzz', funnelId: null, pieceId: null, estagio: 'yyy', valorCentavos: null, notas: null, proximaAcao: null, proximaData: null, createdAt: new Date(0), updatedAt: new Date(0) };
    expect(leadOf(row)).toMatchObject({ origem: 'outro', estagio: 'novo' });
  });
});
