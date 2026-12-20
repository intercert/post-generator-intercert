import { describe, expect, it } from 'vitest';
import { createFromActionHref, followUpOrderHref, variationHref } from './next-post';

const post = { kind: 'Reel', date: '12/12/2026', legenda: 'Renove seu certificado\n\nFale com a gente.' };
const params = (href: string) => new URL(href, 'http://x').searchParams;

describe('resultado vira ação', () => {
  it('a variação leva o tema e a legenda para o Criar post', () => {
    const q = params(variationHref(post));
    expect(q.get('tema')).toBe('Renove seu certificado');
    expect(q.get('objetivo')).toBe('Faça uma variação do reel publicado em 12/12/2026, sem repetir o texto: Renove seu certificado Fale com a gente.');
  });

  it('a continuação preenche objetivo e formato em Pedidos', () => {
    const href = followUpOrderHref(post);
    expect(href.startsWith('/pedidos?')).toBe(true);
    expect(params(href).get('formato')).toBe('reel');
    expect(params(href).get('objetivo')).toContain('Dar continuidade ao reel');
  });

  it('o nome genérico de post sem legenda não vira tema', () => {
    const q = params(variationHref({ ...post, kind: 'feed', legenda: 'Post sem legenda' }));
    expect(q.get('tema')).toBeNull();
    expect(q.get('objetivo')).toBe('Faça uma variação do post publicado em 12/12/2026.');
  });

  it('respeita o limite do Criar post', () => {
    const q = params(variationHref({ ...post, legenda: 'a'.repeat(900) }));
    expect(q.get('tema')!.length).toBe(300);
    expect(q.get('objetivo')!.length).toBe(300);
  });

  it('a sugestão do Analista abre o Criar post preenchido', () => {
    expect(params(createFromActionHref({ titulo: 'T', objetivo: 'O' })).get('tema')).toBe('T');
  });
});
