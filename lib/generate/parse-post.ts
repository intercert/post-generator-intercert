// Validação do JSON que a IA de texto devolve.
import { extractJsonObject } from '@/lib/ai-clients';
import { type Brand, formatKindOfSize, type LayoutKind, layoutsFor } from '@/lib/brand';
import { type PostFormat } from '@/lib/formats';
import { IMAGE_SPEC_KEYS, type ImageSpecKey, type PostContent } from '@/lib/generate/types';

// Valida o JSON do LLM. Qualquer desvio lança erro e o chamador cai para o próximo provedor.
export function parsePost(raw: string, format: PostFormat, brand: Brand): PostContent {
  const record = extractJsonObject(raw);

  const required = (key: string, max: number): string => {
    const value = record[key];
    if (typeof value !== 'string' || !value.trim()) throw new Error(`Campo "${key}" ausente ou vazio.`);
    const text = value.trim();
    if (text.length > max) throw new Error(`Campo "${key}" excede ${max} caracteres.`);
    return text;
  };
  // Campos de apoio: o que vier fora do formato é descartado, sem derrubar o provedor
  const optional = (key: string, max: number): string => {
    const value = record[key];
    return typeof value === 'string' ? value.trim().slice(0, max) : '';
  };

  let legenda = required('legenda', format.captionLimit ?? 5000);
  if (!format.hasCaption) {
    // Story e Status: texto de apoio curto, sem hashtags
    legenda = legenda
      .replace(/(^|\s)#[\p{L}\p{N}_]+/gu, '$1')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();
    if (!legenda || legenda.length > 300) throw new Error('Texto de apoio vazio ou longo demais.');
  }

  const allowed = layoutsFor(brand, formatKindOfSize(format.width, format.height)).map((l) => l.tipo);
  const rawLayout = record.layout;
  const layout =
    typeof rawLayout === 'string' && (allowed as string[]).includes(rawLayout) ? (rawLayout as LayoutKind) : allowed[0];

  const rawSpec = typeof record.image_spec === 'object' && record.image_spec !== null ? record.image_spec : {};
  const image_spec = {} as Record<ImageSpecKey, string>;
  for (const key of IMAGE_SPEC_KEYS) {
    const value = (rawSpec as Record<string, unknown>)[key];
    image_spec[key] = typeof value === 'string' ? value.trim().slice(0, 300) : '';
  }

  const itens = Array.isArray(record.itens)
    ? record.itens
        .filter((i): i is string => typeof i === 'string' && i.trim().length > 0)
        .map((i) => i.trim().slice(0, 60))
        .slice(0, 5)
    : [];

  return {
    layout,
    eyebrow: optional('eyebrow', 40),
    titulo: required('titulo', 120),
    subtitulo: optional('subtitulo', 220),
    itens,
    cta: optional('cta', 60),
    legenda,
    image_prompt: required('image_prompt', 1000),
    image_spec
  };
}
