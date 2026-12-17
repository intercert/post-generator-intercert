// Como a arte aparece na caixa de Aprovações, e as regras de mostrar o botão e o andamento em Pedidos.
import { describe, expect, it } from 'vitest';
import { ART_STEPS, artPhase, artStepAt, confirmText, placementLabel } from '@/lib/agents/art-action-view';
import { presentArt } from '@/lib/agents/art-view';
import { costText, readArtOutput, type ArtTaskView } from '@/lib/agents/art-types';
import { presentTask } from '@/lib/agents/inbox-view';

const OUTPUT = { postId: 'p1', date: '2026-12-18', slot: 2, formatId: 'instagram-feed-quadrado', titulo: 'Seu certificado digital sempre em dia', imageProvider: 'Gemini (arte completa, 3 referências)' };

describe('presentArt', () => {
  it('mostra a miniatura pela rota de imagem que já existe, o título, o dia no calendário e o provedor', () => {
    const view = presentArt('Arte: Seu certificado', OUTPUT);
    expect(view.conteudo.imagem).toEqual({ src: '/api/posts/2026-12-18/image?slot=2', alt: 'Arte do post “Seu certificado digital sempre em dia”' });
    const campos = Object.fromEntries(view.conteudo.campos.map((c) => [c.rotulo, c.valor]));
    expect(campos['Post']).toBe('Seu certificado digital sempre em dia');
    expect(campos['Dia no calendário']).toBe('18 de dezembro de 2026 · 2º post do dia');
    expect(campos['Imagem feita por']).toBe('Gemini (arte completa, 3 referências)');
    expect(campos['Situação']).toContain('Nada foi publicado');
    expect(view.resumo).toContain('18 de dezembro');
    expect(view.resumo).toContain('Gemini');
    expect(view.href).toBe('/?data=2026-12-18&pos=2');
    expect(view.editavel).toBeNull();
  });

  it('um output fora do formato vira um cartão simples, sem erro', () => {
    for (const bad of [null, undefined, 'texto', {}, { postId: 'x', date: 'ontem', slot: 1 }, { postId: 'x', date: '2026-12-18', slot: 9 }]) {
      const view = presentArt('Arte: x', bad);
      expect(view.resumo).toBe('Arte: x');
      expect(view.conteudo.imagem).toBeUndefined();
      expect(view.href).toBeNull();
    }
  });

  it('a caixa usa presentArt para a tarefa de tipo arte', () => {
    expect(presentTask('arte', 'Arte: x', OUTPUT).conteudo.imagem?.src).toBe('/api/posts/2026-12-18/image?slot=2');
  });

  it('nada no cartão traz bytes da imagem', () => {
    expect(JSON.stringify(presentArt('Arte: x', OUTPUT))).not.toContain('base64');
  });
});

describe('readArtOutput', () => {
  it('lê o que o Diretor de arte grava', () => {
    expect(readArtOutput(OUTPUT)).toEqual(OUTPUT);
  });

  it('descarta o que não tem post, dia ou posição válidos', () => {
    expect(readArtOutput({ ...OUTPUT, postId: '' })).toBeNull();
    expect(readArtOutput({ ...OUTPUT, date: '2026-02-30' })).toBeNull();
    expect(readArtOutput({ ...OUTPUT, slot: 3 })).toBeNull();
  });
});

describe('artPhase', () => {
  const base = { loading: false, failedToLoad: false, imageConfigured: true, working: false, arte: null };
  const arte = (estado: ArtTaskView['estado']): ArtTaskView => ({ id: 'a', requestId: 'r', postTaskId: 'p', titulo: 't', estado, nota: null, arte: null, createdAt: '2026-12-17T12:00:00.000Z' });

  it('cada situação tem a sua fase', () => {
    expect(artPhase({ ...base, loading: true })).toBe('carregando');
    expect(artPhase({ ...base, failedToLoad: true })).toBe('erro');
    expect(artPhase({ ...base, imageConfigured: false })).toBe('sem-ia');
    expect(artPhase(base)).toBe('pedir');
    expect(artPhase({ ...base, working: true })).toBe('gerando');
    expect(artPhase({ ...base, arte: arte('em_andamento') })).toBe('gerando');
    expect(artPhase({ ...base, arte: arte('falhou') })).toBe('falhou');
    expect(artPhase({ ...base, arte: arte('pendente') })).toBe('falhou');
    expect(artPhase({ ...base, arte: arte('aguardando_aprovacao') })).toBe('entregue');
    expect(artPhase({ ...base, arte: arte('aprovada') })).toBe('aprovada');
    expect(artPhase({ ...base, arte: arte('recusada') })).toBe('recusada');
  });

  it('enquanto gera, a tela não volta para o botão mesmo sem IA lida', () => {
    expect(artPhase({ ...base, imageConfigured: false, working: true })).toBe('gerando');
  });
});

describe('etapas, local e aviso de custo', () => {
  it('as etapas avançam com o tempo e param na última', () => {
    expect(artStepAt(0)).toBe(0);
    expect(artStepAt(10)).toBe(1);
    expect(artStepAt(200)).toBe(ART_STEPS.length - 1);
  });

  it('descreve o dia e a posição', () => {
    expect(placementLabel('2026-12-24', 1)).toBe('24 de dezembro de 2026 · 1º post do dia');
  });

  it('o aviso de custo diz o valor, que é estimativa e que nada é publicado', () => {
    const text = confirmText(costText(0.04).texto);
    expect(text).toContain('US$ 0,04');
    expect(text).toContain('Custo estimado');
    expect(text).toContain('Nada é publicado');
  });

  it('sem preço conhecido não inventa um valor', () => {
    expect(costText(null)).toEqual({ usd: null, maxUsd: null, texto: 'sem estimativa de preço para a IA de imagem configurada' });
  });
});
