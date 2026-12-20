// Versões de arte e legenda de uma camada da estratégia (teste de versões). Funções puras: quem fala com a IA é passado de
// fora, então dá para testar sem rede. Cada versão é uma geração completa (texto + imagem) e tem custo.
import type { StrategyLayer, StrategyView } from './types';
import { layerTheme } from './view';

export const VERSION_COUNTS = [1, 2, 3] as const;
export type VersionCount = (typeof VERSION_COUNTS)[number];

/** Os mesmos limites de /api/generate: o que passar disso o servidor cortaria (ou recusaria, no tema). */
const MAX = { topic: 500, objetivo: 300, detalhes: 600 } as const;

const ANGLES = ['Abra pelo benefício principal.', 'Abra pelo problema que o público vive.', 'Abra com uma pergunta direta ao público.'] as const;

export interface LayerArtRequest {
  topic: string;
  objetivo: string;
  detalhes: string;
}

/** O pedido de uma versão. Com mais de uma, cada versão abre por um ângulo diferente, para a comparação valer. */
export function layerArtRequest(
  estrategia: Pick<StrategyView, 'briefing'>,
  layer: Pick<StrategyLayer, 'nome' | 'acao' | 'publico' | 'anuncio'>,
  version: number,
  total: number
): LayerArtRequest {
  const { briefing } = estrategia;
  const fatos = (
    [
      ['Produto', briefing.produto],
      ['Preço', briefing.preco],
      ['Desconto', briefing.desconto],
      ['Prazo', briefing.prazo],
      ['Link', briefing.link]
    ] as const
  )
    .filter(([, valor]) => valor?.trim())
    .map(([nome, valor]) => `${nome}: ${valor!.trim()}.`);

  // O ângulo e os fatos vêm primeiro: se faltar espaço, o corte cai na legenda sugerida
  const detalhes = [
    total > 1 ? ANGLES[version % ANGLES.length] : '',
    ...fatos,
    layer.publico.trim() ? `Público: ${layer.anuncio?.publico.trim() || layer.publico.trim()}.` : '',
    layer.anuncio?.legenda.trim() ? `Legenda sugerida: ${layer.anuncio.legenda.trim()}` : ''
  ]
    .filter(Boolean)
    .join(' ');

  return {
    topic: layerTheme(layer).slice(0, MAX.topic),
    objetivo: briefing.intencao.trim().slice(0, MAX.objetivo),
    detalhes: detalhes.slice(0, MAX.detalhes)
  };
}

export const versionLabel = (index: number): string => `Versão ${'ABC'[index] ?? index + 1}`;

export type VersionResult<T> = { status: 'ok'; value: T } | { status: 'erro'; message: string; legenda: string | null };

/** O que o gerador lança quando o texto saiu mas a arte não: a legenda se salva. */
export class ArtFailure extends Error {
  constructor(
    message: string,
    readonly legenda: string
  ) {
    super(message);
  }
}

/**
 * Gera as versões uma depois da outra (menos pressão nas IAs) e avisa a cada uma que termina. Se só a arte falhar, segue
 * para a próxima; qualquer outra falha (teto de gasto, texto, rede) para tudo, para não repetir um pedido que vai falhar.
 */
export async function runVersions<T>(count: VersionCount, generate: (index: number) => Promise<T>, onResult: (result: VersionResult<T>) => void): Promise<void> {
  for (let i = 0; i < count; i++) {
    try {
      onResult({ status: 'ok', value: await generate(i) });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Não foi possível gerar esta versão.';
      const artOnly = error instanceof ArtFailure;
      onResult({ status: 'erro', message, legenda: artOnly ? error.legenda : null });
      if (!artOnly) return;
    }
  }
}
