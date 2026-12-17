// O cartão "Revisão da marca" desenhado no servidor (sem navegador): confere os estados da tela e que nada some.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { BrandReview as Review, ReviewPoint } from '@/lib/agents/brand-review-types';
import BrandReview from './BrandReview';
import type { ReviewState } from './use-brand-review';

const ia = { usada: true, provider: 'gemini', model: 'm', aviso: null };
const point = (patch: Partial<ReviewPoint> = {}): ReviewPoint => ({ tipo: 'portugues', gravidade: 'atencao', trecho: 'vc', motivo: 'Abreviação informal.', sugestao: 'você', ...patch });

const render = (state: ReviewState, caption = 'A gente fala com vc.') =>
  renderToStaticMarkup(createElement(BrandReview, { state, caption, onRun: () => {}, onApply: () => {} }));

const done = (review: Partial<Review>): ReviewState => ({ status: 'done', review: { veredito: 'ajustar', pontos: [], parecer: 'Parecer.', ia, ...review } });

describe('cartão Revisão da marca', () => {
  it('antes da revisão (vazio): explica e oferece "Revisar agora"', () => {
    const html = render({ status: 'idle' });
    expect(html).toContain('Revisão da marca');
    expect(html).toContain('ainda não conferiu');
    expect(html).toContain('Revisar agora');
  });

  it('carregando: mostra o aviso e trava o botão, sem esconder o resto da tela', () => {
    const html = render({ status: 'loading' });
    expect(html).toContain('Conferindo o texto');
    expect(html).toContain('aria-busy="true"');
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Revisar de novo<\/button>/);
  });

  it('erro: mostra a mensagem como alerta, com "Tentar de novo"', () => {
    const html = render({ status: 'error', message: 'Servidor fora do ar.' });
    expect(html).toContain('role="alert"');
    expect(html).toContain('Servidor fora do ar.');
    expect(html).toContain('Tentar de novo');
  });

  it('sem pontos: veredito OK e "Nenhum ponto encontrado"', () => {
    const html = render(done({ veredito: 'ok', parecer: 'Nada a ajustar no texto.' }));
    expect(html).toContain('data-verdict="ok"');
    expect(html).toContain('>OK<');
    expect(html).toContain('Nenhum ponto encontrado');
    expect(html).toContain('Revisar de novo');
  });

  it('com pontos: do mais grave ao mais leve, com trecho, motivo, sugestão e o botão de aplicar', () => {
    const html = render(
      done({
        veredito: 'revisar',
        pontos: [point({ gravidade: 'info', trecho: 'fala', motivo: 'Detalhe.', sugestao: null }), point({ gravidade: 'grave', tipo: 'promessa', trecho: 'A gente', motivo: 'Promessa forte.', sugestao: 'Nós' })]
      })
    );
    expect(html).toContain('data-verdict="revisar"');
    expect(html.indexOf('Promessa forte.')).toBeLessThan(html.indexOf('Detalhe.'));
    expect(html).toContain('1 grave · 1 informação');
    expect(html).toContain('Aplicar sugestão');
    expect(html).toContain('Promessa');
    expect(html).toContain('só sugere');
  });

  it('o botão de aplicar some quando o trecho não está mais na legenda', () => {
    const html = render(done({ veredito: 'ajustar', pontos: [point()] }), 'Legenda já corrigida.');
    expect(html).not.toContain('Aplicar sugestão<');
    expect(html).toContain('não está na legenda');
  });

  it('parecer parcial (sem IA) aparece junto do veredito', () => {
    const html = render(done({ veredito: 'ok', parecer: 'Nada a ajustar no texto. Conferência parcial: só as regras automáticas rodaram.', ia: { usada: false, provider: null, model: null, aviso: 'sem IA' } }));
    expect(html).toContain('Conferência parcial');
  });
});
