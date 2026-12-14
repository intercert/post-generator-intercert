import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FORMAT_ID,
  DEFAULT_NETWORK,
  FORMATS,
  NETWORKS,
  NETWORK_LABELS,
  getFormat,
  getNetwork,
  type NetworkId
} from '@/lib/formats';

const DALLE_ESPERADO = {
  '1:1': '1024x1024',
  '3:4': '1024x1792',
  '9:16': '1024x1792',
  '16:9': '1792x1024'
} as const;

describe('T-08 catálogo de formatos', () => {
  it('getFormat acha o formato padrão e devolve undefined para id desconhecido ou fora do tipo', () => {
    expect(getFormat(DEFAULT_FORMAT_ID)?.network).toBe(DEFAULT_NETWORK);
    expect(getFormat('nao-existe')).toBeUndefined();
    expect(getFormat(5)).toBeUndefined();
    expect(getFormat(null)).toBeUndefined();
  });

  it('cada formato tem um id único e pertence à rede que o lista', () => {
    expect(FORMATS.length).toBeGreaterThan(0);
    expect(new Set(FORMATS.map((f) => f.id)).size).toBe(FORMATS.length);
    for (const network of NETWORKS) {
      for (const format of network.formats) expect(format.network).toBe(network.id);
    }
  });

  it('dimensões, orientação e tamanhos de imagem são coerentes entre si', () => {
    for (const f of FORMATS) {
      expect(Number.isInteger(f.width) && f.width > 0, f.id).toBe(true);
      expect(Number.isInteger(f.height) && f.height > 0, f.id).toBe(true);
      const orientacao = f.width === f.height ? 'square' : f.height > f.width ? 'portrait' : 'landscape';
      expect(f.orientation, f.id).toBe(orientacao);
      expect(f.dalleSize, f.id).toBe(DALLE_ESPERADO[f.imagenRatio]);
      expect(f.safeTop, f.id).toBeGreaterThanOrEqual(0);
      expect(f.safeBottom, f.id).toBeGreaterThanOrEqual(0);
    }
  });

  it('getNetwork devolve a rede pedida e cai na primeira quando ela não existe', () => {
    expect(getNetwork('instagram').id).toBe('instagram');
    expect(getNetwork('inexistente' as NetworkId)).toBe(NETWORKS[0]);
  });

  it('toda rede tem rótulo e a rede padrão existe no catálogo', () => {
    expect(NETWORKS.some((n) => n.id === DEFAULT_NETWORK)).toBe(true);
    for (const network of NETWORKS) expect(NETWORK_LABELS[network.id], network.id).toBeTruthy();
  });
});
