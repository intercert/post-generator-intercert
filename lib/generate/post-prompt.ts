// Textos da arte e o prompt completo do post (para reaproveitar em outra IA de imagem).
import { type Brand, formatKindOfSize, LAYOUT_HELP, LAYOUT_LABELS, layoutsFor, LOGO_POSITION_LABELS, logoPositionFor, MOTIF_LABELS } from '@/lib/brand';
import { NETWORK_LABELS, type PostFormat } from '@/lib/formats';
import { LAYOUT_IMAGE_HINT } from '@/lib/generate/image';
import { type PostContent } from '@/lib/generate/types';

export const ORIENTATION_EN = { square: 'square', portrait: 'vertical', landscape: 'horizontal' } as const;


export const LOGO_POSITION_TEXT = {
  'rodape-centro': 'centralizada na parte inferior',
  'rodape-direita': 'no canto inferior direito',
  'rodape-esquerda': 'no canto inferior esquerdo',
  'topo-esquerda': 'no canto superior esquerdo',
  'topo-centro': 'centralizada no topo'
} as const;

/** Corta o texto no limite, preferindo terminar numa quebra de linha, para não deixar uma regra pela metade. */
export function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastBreak = cut.lastIndexOf('\n');
  return (lastBreak > max * 0.6 ? cut.slice(0, lastBreak) : cut).trim();
}

export const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/** Separa o título em texto limpo e a frase-chave marcada com ** **. */
export function splitTitle(titulo: string): { plain: string; highlights: string[] } {
  const highlights = [...titulo.matchAll(/\*\*(.+?)\*\*/g)].map((m) => m[1].trim());
  return { plain: titulo.replace(/\*\*/g, ''), highlights };
}

/** Linhas com os textos exatos que entram na arte (rótulo, título, apoio, lista e fechamento). */
export function artTextLines(content: PostContent, brand: Brand): string[] {
  const { plain, highlights } = splitTitle(content.titulo);
  const highlightStyle =
    brand.destaqueEstilo === 'caixa'
      ? `sobre uma caixa arredondada na cor de destaque (${brand.corDestaque})`
      : `em negrito na cor de destaque (${brand.corDestaque})`;
  const texts: string[] = [];
  if (content.eyebrow) texts.push(`- Rótulo superior (caixa alta, pequeno, com espaçamento entre letras): "${content.eyebrow}"`);
  texts.push(
    `- Título: "${plain}"${highlights.length ? `. Destaque ${highlights.map((h) => `"${h}"`).join(' e ')} ${highlightStyle}` : ''}`
  );
  if (content.subtitulo) texts.push(`- Texto de apoio (dentro de um card): "${content.subtitulo}"`);
  if (content.itens.length) texts.push(`- Lista (cada item com um ícone de check): ${content.itens.map((i) => `"${i}"`).join(', ')}`);
  if (content.cta) texts.push(`- Fechamento: "${content.cta}"`);
  return texts;
}

/** Descrição do desenho de fundo da marca. */
export function motifText(brand: Brand): string {
  return brand.motivo === 'nenhum'
    ? 'Sem desenho de fundo; fundo limpo.'
    : `${brand.motivoDetalhe || `Desenho de fundo: ${MOTIF_LABELS[brand.motivo].toLowerCase()}, muito sutil, quase transparente, tom sobre tom, sem competir com o texto.`} Não adicione outros enfeites geométricos pequenos além disso.`;
}

/**
 * Prompt do POST COMPLETO, para colar em outra IA de imagem (ChatGPT, Gemini, etc.): foto, textos,
 * cards, logo e desenho de fundo, tudo descrito para a imagem sair pronta para publicar.
 * Diferente do prompt da foto, aqui os textos e a logo entram na arte.
 */
export function buildPostPrompt(content: PostContent, format: PostFormat, brand: Brand) {
  const { plain, highlights } = splitTitle(content.titulo);
  const divisor = gcd(format.width, format.height);
  const aspect = `${format.width / divisor}:${format.height / divisor}`;
  const kind = formatKindOfSize(format.width, format.height);
  const layoutInfo = layoutsFor(brand, kind).find((l) => l.tipo === content.layout);
  const layoutText = layoutInfo?.descricao || LAYOUT_HELP[content.layout];
  const logoPosition = logoPositionFor(brand, kind);
  const logoPos = LOGO_POSITION_TEXT[logoPosition];
  const safe =
    format.safeTop || format.safeBottom
      ? `Mantenha textos e logo fora das faixas de ${format.safeTop}px no topo e ${format.safeBottom}px no rodapé (a interface do app cobre essas áreas). `
      : '';

  const texts = artTextLines(content, brand);
  const motif = motifText(brand);

  const prompt = [
    `Crie a ARTE FINAL de um post de ${NETWORK_LABELS[format.network]} (${format.label}, ${format.width}×${format.height}px, proporção ${aspect}) para a marca ${brand.nome}, pronta para publicar: a foto, TODOS os textos, os cards e a logo já aplicados na própria imagem. Se houver imagens de referência anexadas, siga fielmente o estilo delas (composição, cores, fontes, cards, logo e desenho de fundo).`,
    '',
    '1) FOTO / CENA',
    `${content.image_prompt.replace(/[.\s]+$/, '')}. ${LAYOUT_IMAGE_HINT[content.layout]}.`,
    '',
    `2) LAYOUT (${LAYOUT_LABELS[content.layout]})`,
    layoutText,
    safe.trim(),
    '',
    '3) TEXTOS NA ARTE (escreva exatamente como abaixo, em português do Brasil, com a acentuação correta; não traduza, não invente e não acrescente nenhuma outra palavra)',
    ...texts,
    '',
    '4) LOGO',
    `Use a logo oficial anexada, sem redesenhar, sem trocar cores ou proporções e sem inventar outra. ${brand.logoDescricao}`.trim(),
    `Posição: ${logoPos}, em tamanho pequeno (cerca de 20 a 25% da largura da arte). Se nenhuma logo for anexada, reproduza a logo exatamente como descrita acima.`,
    '',
    '5) DESENHO DE FUNDO',
    motif,
    '',
    '6) CORES E TIPOGRAFIA',
    `Cores: principal ${brand.corPrimaria}, destaque ${brand.corDestaque}, fundo claro ${brand.corFundo}, texto ${brand.corTexto}. Tipografia: ${brand.tipografia}`,
    brand.paleta ? `Paleta oficial (use somente estas cores):\n${brand.paleta}` : '',
    brand.elementos ? `Elementos que se repetem na marca: ${brand.elementos}` : '',
    '',
    brand.manual ? '7) REGRAS OFICIAIS DO MANUAL DE IDENTIDADE (obrigatórias)' : '',
    brand.manual ? clip(brand.manual, 1800) : '',
    '',
    brand.manual ? '8) NÃO FAÇA' : '7) NÃO FAÇA',
    `Não escreva texto além do informado; sem erros de ortografia; sem logo diferente da anexada; sem marca d'água. ${brand.evitar}`.trim()
  ]
    .filter((line, i, all) => line !== '' || (all[i - 1] !== '' && i > 0))
    .join('\n');

  const json = {
    canvas: {
      network: NETWORK_LABELS[format.network],
      format: format.label,
      width: format.width,
      height: format.height,
      aspect_ratio: aspect
    },
    layout: { type: content.layout, description: layoutText },
    photo: { prompt: content.image_prompt, composition: LAYOUT_IMAGE_HINT[content.layout], style: brand.estiloImagem },
    texts: {
      eyebrow: content.eyebrow || null,
      title: plain,
      title_highlight: highlights,
      highlight_style: brand.destaqueEstilo === 'caixa' ? 'caixa colorida' : 'negrito colorido',
      subtitle: content.subtitulo || null,
      list: content.itens,
      closing: content.cta || null,
      language: 'pt-BR',
      note: 'escrever exatamente, sem acrescentar palavras'
    },
    logo: {
      use_attached_file: true,
      description: brand.logoDescricao || null,
      position: LOGO_POSITION_LABELS[logoPosition],
      width_percent: 22
    },
    background_motif: brand.motivo === 'nenhum' ? null : { type: brand.motivo, detail: brand.motivoDetalhe || null },
    colors: { primary: brand.corPrimaria, accent: brand.corDestaque, background: brand.corFundo, text: brand.corTexto },
    official_palette: brand.paleta || null,
    brand_manual_rules: brand.manual ? clip(brand.manual, 1800) : null,
    typography: brand.tipografia,
    recurring_elements: brand.elementos || null,
    avoid: brand.evitar || null
  };

  return { prompt, json };
}
