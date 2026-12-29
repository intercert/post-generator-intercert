import { describe, expect, it } from 'vitest';
import { createCaptureGuard, publicRoute, readBody } from './http';
import { newCode, parseLinkInput } from './capture';
import { openBio, openPublicLink, submitForm } from './public';
import { memoryCaptureRepo } from './repo';
import { loadResults, salesLines, summarizeResults } from './results';

const form = { nome: 'Maria', contato: '11 91234-5678', aceite: true };
const link = (over: Record<string, unknown> = {}) => parseLinkInput({ titulo: 'Oferta', origem: 'post', date: '2026-12-20', naBio: true, ...over });

async function setup() {
  const repo = memoryCaptureRepo(() => new Date('2026-12-20T12:00:00Z'));
  const a = await repo.create('a', newCode(), link());
  const b = await repo.create('b', newCode(), link({ titulo: 'Da outra' }));
  return { repo, a, b, deps: { repo, now: () => new Date('2026-12-20T12:00:00Z') } };
}

describe('registrar o clique', () => {
  it('soma no link certo e só quando conta', async () => {
    const { repo, a, deps } = await setup();
    await openPublicLink(deps, a.codigo, true);
    await openPublicLink(deps, a.codigo, false);
    expect((await repo.list('a'))[0]!.cliques).toBe(1);
    expect((await repo.list('b'))[0]!.cliques).toBe(0);
  });

  it('a resposta não leva id, empresa nem contador, e não há redirecionamento para fora do wa.me', async () => {
    const { repo, deps } = await setup();
    await repo.saveConfig('a', { whatsapp: '5511912345678', aceiteTexto: null, politicaUrl: null }, newCode);
    const direct = await repo.create('a', newCode(), link({ destino: 'whatsapp' }));
    const view = await openPublicLink(deps, direct.codigo, true);
    expect(Object.keys(view).sort()).toEqual(['aceite', 'empresa', 'modo', 'politicaUrl', 'titulo', 'whatsappUrl']);
    expect(view.whatsappUrl).toMatch(/^https:\/\/wa\.me\/5511912345678\?text=/);
    await repo.saveConfig('a', { whatsapp: null, aceiteTexto: null, politicaUrl: null }, newCode);
    expect(await openPublicLink(deps, direct.codigo, false)).toMatchObject({ modo: 'formulario', whatsappUrl: null });
  });

  it('código errado, inexistente ou desativado responde igual', async () => {
    const { repo, a, deps } = await setup();
    await repo.update('a', a.id, { ativo: false });
    for (const code of ['x', newCode(), a.codigo]) {
      await expect(openPublicLink(deps, code, true)).rejects.toMatchObject({ status: 404, message: 'Este link não está disponível.' });
      await expect(submitForm(deps, code, form)).rejects.toMatchObject({ status: 404 });
    }
  });
});

describe('formulário público', () => {
  it('cria o lead na empresa e com a origem do link, ignorando o que o visitante disser', async () => {
    const { repo, a, deps } = await setup();
    await submitForm(deps, a.codigo, { ...form, origem: 'indicacao', workspaceId: 'b', linkId: 'outro' });
    expect(repo.leads).toHaveLength(1);
    expect(repo.leads[0]).toMatchObject({ workspaceId: 'a', origem: 'post', linkId: a.id, aceiteEm: new Date('2026-12-20T12:00:00Z') });
    expect(repo.leads[0]!.aceiteTexto).toContain('Autorizo');
  });

  it('o campo-isca e o envio repetido não gravam de novo', async () => {
    const { repo, a, deps } = await setup();
    await submitForm(deps, a.codigo, { ...form, site: 'http://spam' });
    expect(repo.leads).toHaveLength(0);
    await submitForm(deps, a.codigo, form);
    await submitForm(deps, a.codigo, form);
    expect(repo.leads).toHaveLength(1);
  });
});

describe('bio', () => {
  it('mostra só os links ativos e marcados da própria empresa', async () => {
    const { repo, a, deps } = await setup();
    await repo.create('a', newCode(), link({ titulo: 'Fora da bio', naBio: false }));
    const config = await repo.config('a', newCode);
    expect((await openBio(deps, config.bioCodigo)).links).toEqual([{ titulo: 'Oferta', codigo: a.codigo }]);
    await expect(openBio(deps, newCode())).rejects.toMatchObject({ status: 404 });
  });
});

describe('resultados', () => {
  it('soma cliques, contatos, vendas e valor no post certo, por empresa', async () => {
    const { repo, a, deps } = await setup();
    await openPublicLink(deps, a.codigo, true);
    await submitForm(deps, a.codigo, form);
    await submitForm(deps, a.codigo, { ...form, contato: 'j@exemplo.com' });
    Object.assign(repo.leads[0]!, { estagio: 'ganho', valorCentavos: 15000 });
    repo.media.push({ workspaceId: 'a', mediaRowId: 'm1', date: '2026-12-20', slot: 1 });
    const rows = await loadResults(repo, 'a');
    expect(rows).toEqual([expect.objectContaining({ cliques: 1, contatos: 2, vendas: 1, valorCentavos: 15000, mediaRowIds: ['m1'] })]);
    expect(salesLines(rows)[0]).toContain('1 vendas, R$ 150,00');
    expect(salesLines(rows)[0]).not.toContain('Maria');
    expect(await loadResults(repo, 'b')).toEqual([expect.objectContaining({ titulo: 'Da outra', contatos: 0, valorCentavos: null })]);
  });

  it('o que não dá para saber fica nulo, nunca zero', () => {
    const rows = summarizeResults([{ id: '1', titulo: 'Zap', origem: 'avulso', destino: 'whatsapp', date: null, slot: null, funnelId: null, pieceId: null, cliques: 3 }], []);
    expect(rows[0]).toMatchObject({ contatos: null, vendas: null, valorCentavos: null });
    expect(salesLines(rows)).toEqual([]);
  });
});

describe('limites das rotas públicas', () => {
  const headers = (ip: string) => new Headers({ 'x-forwarded-for': ip });

  it('limita os envios por IP e bloqueia quem adivinha códigos', () => {
    const guard = createCaptureGuard(() => 0);
    for (let i = 0; i < 5; i++) guard.check(headers('1.1.1.1'), 'abc', 'envio');
    expect(() => guard.check(headers('1.1.1.1'), 'abc', 'envio')).toThrow(/Muitas tentativas/);
    for (let i = 0; i < 15; i++) guard.failed(headers('2.2.2.2'));
    expect(() => guard.check(headers('2.2.2.2'), 'abc', 'ver')).toThrow();
  });

  it('o mesmo aparelho conta um clique a cada dez minutos', () => {
    let now = 0;
    const guard = createCaptureGuard(() => now);
    expect(guard.countsClick(headers('1.1.1.1'), 'abc')).toBe(true);
    expect(guard.countsClick(headers('1.1.1.1'), 'abc')).toBe(false);
    now = 11 * 60 * 1000;
    expect(guard.countsClick(headers('1.1.1.1'), 'abc')).toBe(true);
  });

  it('o erro inesperado não mostra detalhe e o corpo grande é recusado', async () => {
    const req = new Request('http://localhost/x', { method: 'POST', body: 'a'.repeat(5000) });
    await expect(readBody(req)).rejects.toMatchObject({ status: 413 });
    const spy = console.error;
    console.error = () => undefined;
    const res = await publicRoute(new Request('http://localhost/x'), 'abc', 'ver', async () => {
      throw new Error('senha do banco em 10.0.0.1');
    });
    console.error = spy;
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain('10.0.0.1');
  });
});
