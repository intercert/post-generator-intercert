import { describe, expect, it } from 'vitest';
import { memoryFunnelRepo, readBrief, readStages } from './funnel-repo';
import { SAMPLE_BRIEF, SAMPLE_FUNNEL } from './funnel-sample';

const data = () => ({ titulo: SAMPLE_FUNNEL.titulo, briefing: SAMPLE_BRIEF, resumo: SAMPLE_FUNNEL.resumo, etapas: SAMPLE_FUNNEL.etapas, pecas: SAMPLE_FUNNEL.pecas.map((p) => ({ etapa: p.etapa, tipo: p.tipo, titulo: p.titulo, tema: p.tema, cta: p.cta, dia: p.dia })) });

describe('repositório do funil em memória', () => {
  it('nunca mostra nem muda o funil de outra empresa (INV-3)', async () => {
    const repo = memoryFunnelRepo();
    const f = await repo.create('a', data());
    expect(await repo.find('b', f.id)).toBeNull();
    expect(await repo.list('b')).toEqual([]);
    expect(await repo.updateMeta('b', f.id, { titulo: 'x' })).toBeNull();
    expect(await repo.markSent('b', f.id, [f.pecas[0].id], 'req')).toBe(0);
    expect(await repo.setPieceTexto('b', f.id, f.pecas[0].id, 'texto')).toBeNull();
    expect((await repo.find('a', f.id))?.pecas[0].requestId).toBeNull();
  });

  it('só marca como enviada a peça que ainda não tinha pedido', async () => {
    const repo = memoryFunnelRepo();
    const f = await repo.create('a', data());
    const ids = f.pecas.map((p) => p.id);
    expect(await repo.markSent('a', f.id, ids.slice(0, 2), 'r1')).toBe(2);
    expect(await repo.markSent('a', f.id, ids.slice(0, 3), 'r2')).toBe(1);
    const list = await repo.list('a');
    expect(list[0].enviadas).toBe(2); // só peças do Instagram contam; a mensagem fica de fora
  });

  it('edita só os campos enviados e guarda o texto da peça de apoio', async () => {
    const repo = memoryFunnelRepo();
    const f = await repo.create('a', data());
    const edited = await repo.editPieces('a', f.id, [{ id: f.pecas[0].id, titulo: 'Novo título' }]);
    expect(edited?.pecas[0]).toMatchObject({ titulo: 'Novo título', tema: f.pecas[0].tema });
    const piece = await repo.setPieceTexto('a', f.id, f.pecas[2].id, 'Olá!');
    expect(piece?.texto).toBe('Olá!');
  });
});

describe('leitura do que está gravado', () => {
  it('ignora etapa desconhecida e dá padrão ao briefing quebrado', () => {
    expect(readStages([{ etapa: 'xyz' }, 'lixo', { etapa: 'atracao', objetivo: 'a', mensagem: 'b', metrica: 'c', diaInicio: 1, diaFim: 5 }])).toHaveLength(1);
    expect(readStages(null)).toEqual([]);
    expect(readBrief(null)).toMatchObject({ tipo: 'leads', duracaoDias: 30, ritmo: 'normal' });
    expect(readBrief({ duracaoDias: 999, tipo: 'vendas' })).toMatchObject({ duracaoDias: 60, tipo: 'vendas' });
  });
});
