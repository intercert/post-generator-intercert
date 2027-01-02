import { describe, expect, it } from 'vitest';
import { parseLinkInput, siteUrlOf } from './capture';
import { memoryCaptureRepo } from './repo';
import { loadResults } from './results';
import { checkSignature, receiveSale, saleSignature } from './sales';

describe('link para o site e venda avisada pelo site', () => {
  it('exige https e acrescenta o código ao endereço', () => {
    expect(() => parseLinkInput({ titulo: 'x', origem: 'anuncio', destino: 'site', url: 'http://a.com' })).toThrow();
    expect(siteUrlOf('https://a.com/comprar?p=1', 'abc', 'anuncio')).toContain('p=1&ic=abc');
  });

  it('recusa assinatura errada ou velha', () => {
    const now = 1_000_000_000;
    const ts = String(now / 1000);
    expect(() => checkSignature('s', ts, saleSignature('s', ts, '{}'), '{}', now)).not.toThrow();
    expect(() => checkSignature('s', ts, saleSignature('outro', ts, '{}'), '{}', now)).toThrow();
    expect(() => checkSignature('s', ts, saleSignature('s', ts, '{}'), '{}', now + 600_000)).toThrow();
  });

  it('conta o pedido uma vez e tira quando é cancelado', async () => {
    const repo = memoryCaptureRepo();
    const link = await repo.create('w', 'abcdefghjk', parseLinkInput({ titulo: 'PJ', origem: 'anuncio', destino: 'site', url: 'https://a.com' }));
    const sale = { ic: link.codigo, pedido: '1', valorCentavos: 21000 };
    await receiveSale(repo, sale);
    await receiveSale(repo, sale);
    expect((await loadResults(repo, 'w'))[0]).toMatchObject({ vendas: 1, valorCentavos: 21000, contatos: null });
    await receiveSale(repo, { ...sale, cancelada: true });
    expect((await loadResults(repo, 'w'))[0]!.vendas).toBeNull();
  });
});
