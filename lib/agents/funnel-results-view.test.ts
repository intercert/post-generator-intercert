import { describe, expect, it } from 'vitest';
import { flowLine, metricCoverage, metricValue, pieceNumbers, postLabel, postOptions, situationView } from '@/lib/agents/funnel-results-view';

describe('funnel-results-view', () => {
  it('número ausente é "Sem dado"; zero verdadeiro é "0"', () => {
    expect(metricValue({ total: null, comDado: 0, semDado: 3 })).toBe('Sem dado');
    expect(metricValue({ total: 0, comDado: 1, semDado: 0 })).toBe('0');
    expect(metricValue({ total: 12345, comDado: 2, semDado: 0 })).toBe('12.345');
    expect(metricValue(null)).toBe('Sem dado');
  });

  it('diz de quantos posts a soma veio', () => {
    expect(metricCoverage({ total: 5, comDado: 2, semDado: 1 })).toBe('em 2 de 3 posts');
    expect(metricCoverage({ total: 5, comDado: 3, semDado: 0 })).toBe('em todos os 3 posts');
    expect(metricCoverage({ total: 5, comDado: 1, semDado: 0 })).toBe('em 1 post');
    expect(metricCoverage({ total: null, comDado: 0, semDado: 3 })).toBe('nenhum dos 3 posts tem esse número');
    expect(metricCoverage({ total: null, comDado: 0, semDado: 0 })).toBe('');
  });

  it('a linha de contagens usa o singular e o plural', () => {
    expect(flowLine({ planejadas: 3, escritas: 2, ligadas: 1, publicadas: 1, coletadas: 0 })).toBe('3 planejadas · 2 escritas · 1 ligada · 1 publicada');
    expect(flowLine({ planejadas: 0, escritas: 0, ligadas: 0, publicadas: 0, coletadas: 0 })).toBe('0 planejadas · 0 escritas · 0 ligadas · 0 publicadas');
  });

  it('a situação da peça tem rótulo e tom', () => {
    expect(situationView('publicada-com-numeros')).toEqual({ label: 'Publicado, com números', tone: 'ok' });
    expect(situationView(undefined).label).toBe('Sem post ligado');
  });

  it('formata o post e os números da peça', () => {
    expect(postLabel('2026-12-10', 2)).toBe('10/12/2026 · posição 2');
    expect(postLabel(null, null)).toBe('Sem dado');
    expect(pieceNumbers(null)).toBeNull();
    expect(pieceNumbers({ valores: { reach: null, saved: null, shares: null, likes: 1, comments: 0, total_interactions: 12 } })).toBe('alcance Sem dado · interações 12 · salvamentos Sem dado');
  });

  it('ordena os posts do mais novo ao mais antigo e mostra dia, posição e título', () => {
    const list = postOptions([
      { date: '2026-12-01', slot: 1, titulo: 'Antigo' },
      { date: '2026-12-10', slot: 1, titulo: 'Novo A' },
      { date: '2026-12-10', slot: 2, titulo: '  ' }
    ]);
    expect(list.map((o) => o.value)).toEqual(['2026-12-10:2', '2026-12-10:1', '2026-12-01:1']);
    expect(list[0].label).toBe('10/12/2026 · posição 2 · Sem título');
    expect(list[1].label).toBe('10/12/2026 · posição 1 · Novo A');
  });
});
