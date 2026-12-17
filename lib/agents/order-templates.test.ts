import { describe, expect, it } from 'vitest';
import { parseBriefing, postCount } from './coordinator';
import { BRIEFING_TEMPLATES } from './order-templates';

describe('modelos de pedido', () => {
  it('todo modelo vira um briefing válido', () => {
    for (const t of BRIEFING_TEMPLATES) expect(() => parseBriefing(t.briefing), t.id).not.toThrow();
  });

  it('os ids não se repetem', () => {
    expect(new Set(BRIEFING_TEMPLATES.map((t) => t.id)).size).toBe(BRIEFING_TEMPLATES.length);
  });

  it('só a campanha pede mais de um post, e pede 4', () => {
    const counts = Object.fromEntries(BRIEFING_TEMPLATES.map((t) => [t.id, postCount(t.briefing)]));
    expect(counts).toEqual({ 'data-comemorativa': 1, 'divulgar-servico': 1, 'campanha-4-posts': 4, 'dica-rapida': 1 });
  });
});
