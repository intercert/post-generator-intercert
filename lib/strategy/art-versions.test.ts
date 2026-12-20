import { describe, expect, it, vi } from 'vitest';
import { ArtFailure, layerArtRequest, runVersions, versionLabel, type VersionResult } from './art-versions';

const estrategia = { briefing: { intencao: 'Renovar certificados', preco: 'R$ 150', desconto: '10%' } };
const layer = { nome: 'Base', acao: 'Avisar quem vai vencer', publico: 'Clientes', anuncio: { conteudo: 'Renove já', legenda: 'x'.repeat(900), publico: '', verba: '' } };

describe('layerArtRequest', () => {
  it('leva o tema, a intenção e os fatos informados, dentro dos limites', () => {
    const request = layerArtRequest(estrategia, layer, 0, 1);
    expect(request.topic).toBe('Renove já');
    expect(request.objetivo).toBe('Renovar certificados');
    expect(request.detalhes).toContain('Preço: R$ 150. Desconto: 10%. Público: Clientes.');
    expect(request.detalhes).not.toContain('Prazo');
    expect(request.detalhes.length).toBeLessThanOrEqual(600);
  });

  it('dá um ângulo diferente a cada versão', () => {
    const detalhes = [0, 1, 2].map((i) => layerArtRequest(estrategia, layer, i, 3).detalhes);
    expect(new Set(detalhes).size).toBe(3);
  });

  it('sem anúncio, usa o nome e a ação como tema', () => {
    expect(layerArtRequest(estrategia, { ...layer, anuncio: undefined }, 0, 1).topic).toBe('Base: Avisar quem vai vencer');
  });
});

describe('runVersions', () => {
  const collect = () => {
    const results: VersionResult<number>[] = [];
    return { results, push: (r: VersionResult<number>) => void results.push(r) };
  };

  it('segue depois de falha só da arte e guarda a legenda', async () => {
    const { results, push } = collect();
    await runVersions(3, async (i) => {
      if (i === 0) throw new ArtFailure('Sem imagem', 'Legenda pronta');
      return i;
    }, push);
    expect(results).toEqual([{ status: 'erro', message: 'Sem imagem', legenda: 'Legenda pronta' }, { status: 'ok', value: 1 }, { status: 'ok', value: 2 }]);
  });

  it('para no primeiro erro que não é da arte (teto de gasto, por exemplo)', async () => {
    const { results, push } = collect();
    const generate = vi.fn(async () => {
      throw new Error('Teto atingido');
    });
    await runVersions(3, generate, push);
    expect(generate).toHaveBeenCalledTimes(1);
    expect(results).toEqual([{ status: 'erro', message: 'Teto atingido', legenda: null }]);
  });

  it('nomeia as versões com letras', () => {
    expect([0, 1, 2].map(versionLabel)).toEqual(['Versão A', 'Versão B', 'Versão C']);
  });
});
