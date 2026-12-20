// Confere o JSON que a IA devolveu. Devolve o roteiro pronto, ou nulo se qualquer coisa estiver fora do contrato.
import type { Brand } from '@/lib/brand';
import { inventsData, inventsDiscount, sourcesOf } from '@/lib/strategy/guard';
import { oneLine } from '@/lib/strategy/text';
import { settingsOf } from '@/lib/video/brief';
import { buildMotionPrompt } from '@/lib/video/motion-prompt';
import { VIDEO_STYLE_IDS } from '@/lib/video/styles';
import { VIDEO_DURATIONS, VIDEO_FORMATS, VIDEO_LIMITS, VIDEO_RATIOS, type VideoBrief, type VideoScene, type VideoScript } from '@/lib/video/types';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

class Invalid extends Error {}
const no = (): never => {
  throw new Invalid();
};

interface FieldOptions {
  max?: number;
  /** Texto que vai ao público: não pode anunciar desconto que não existe. */
  publicText?: boolean;
  multiline?: boolean;
  optional?: boolean;
}

export function validateAiScript(raw: unknown, brief: VideoBrief, brand: Brand, ficha = ''): VideoScript | null {
  const sources = sourcesOf({ intencao: brief.pedido }, brand, ficha);
  const field = (value: unknown, o: FieldOptions = {}): string => {
    if (typeof value !== 'string') return no();
    const t = o.multiline ? value.replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').trim() : oneLine(value);
    if (!t) return o.optional ? '' : no();
    if (t.length > (o.max ?? VIDEO_LIMITS.cena) || inventsData(t, sources) || (o.publicText && inventsDiscount(t, sources))) return no();
    return t;
  };
  const list = <T>(value: unknown, max: number, item: (v: unknown) => T): T[] => {
    if (!Array.isArray(value) || value.length > max) return no();
    return value.map(item);
  };
  const oneOf = <T>(values: readonly T[], value: unknown, wanted: T | undefined): T => {
    const found = values.find((x) => x === value);
    return found === undefined || (wanted !== undefined && found !== wanted) ? no() : found;
  };
  const seconds = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v * 10) / 10 : no());

  const scene = (v: unknown): VideoScene => {
    if (!isObj(v)) return no();
    return {
      inicio: seconds(v.inicio),
      fim: seconds(v.fim),
      visual: field(v.visual, { publicText: true }),
      animacao: field(v.animacao),
      textoTela: field(v.textoTela, { max: VIDEO_LIMITS.textoTela, publicText: true, optional: true }),
      narracao: field(v.narracao, { publicText: true, optional: true }),
      som: field(v.som, { optional: true }),
      ...(typeof v.prompt === 'string' && v.prompt.trim() ? { prompt: field(v.prompt) } : {})
    };
  };

  try {
    if (!isObj(raw)) return null;
    const { curto, legenda, itens, cenasMin, cenasMax } = VIDEO_LIMITS;
    const wanted = settingsOf(brief);
    const duracao = oneOf(VIDEO_DURATIONS, raw.duracao, wanted.duracao);
    const cenas = list(raw.cenas, cenasMax, scene);
    if (cenas.length < cenasMin) return null;
    // A linha do tempo não tem buraco nem sobreposição e fecha na duração
    let end = 0;
    for (const c of cenas) {
      if (c.inicio !== end || c.fim <= c.inicio) return null;
      end = c.fim;
    }
    if (end !== duracao) return null;

    const hashtags = list(raw.hashtags, VIDEO_LIMITS.hashtags, (v) => {
      const tag = field(v, { max: 60, publicText: true }).replace(/^#*/, '#');
      return /^#[\p{L}\p{N}_]+$/u.test(tag) ? tag : no();
    });
    const dicas = list(raw.dicas, itens, (v) => field(v));
    if (dicas.length === 0) return null;

    const script: Omit<VideoScript, 'promptMotion'> = {
      titulo: field(raw.titulo, { max: 200, publicText: true }),
      entendimento: field(raw.entendimento, { max: legenda }),
      formato: oneOf(VIDEO_FORMATS, raw.formato, wanted.formato),
      duracao,
      proporcao: oneOf(VIDEO_RATIOS, raw.proporcao, wanted.proporcao),
      estilo: oneOf(VIDEO_STYLE_IDS, raw.estilo, brief.estilo),
      estiloPorque: field(raw.estiloPorque, { max: curto }),
      gancho: field(raw.gancho, { max: curto, publicText: true }),
      cenas,
      trilha: field(raw.trilha, { max: curto }),
      chamadaFinal: field(raw.chamadaFinal, { max: curto, publicText: true }),
      legenda: field(raw.legenda, { max: legenda, publicText: true, multiline: true }),
      hashtags,
      dicas,
      avisos: list(raw.avisos ?? [], itens, (v) => field(v))
    };
    return { ...script, promptMotion: buildMotionPrompt(script, brand) };
  } catch (error) {
    if (error instanceof Invalid) return null;
    throw error;
  }
}
