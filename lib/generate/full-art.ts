// Arte completa feita pela IA a partir de posts de exemplo da marca.
import { type Brand, formatKindOfSize, logoPositionFor } from '@/lib/brand';
import { NETWORK_LABELS, type PostFormat } from '@/lib/formats';
import { artTextLines, clip, gcd, LOGO_POSITION_TEXT, motifText, splitTitle } from '@/lib/generate/post-prompt';
import { type FullArt, type PostContent, type Variety } from '@/lib/generate/types';
import { compareArtText, generateArtWithReferences, pickReferences, readArtText, RefArtError, type References } from '@/lib/ref-art';

/**
 * Prompt da arte COMPLETA feita pela IA com posts de exemplo anexados: o estilo vem das referências,
 * a composição vem do tema. Os textos entram exatos e a logo é a oficial, enviada como imagem.
 */
export function buildReferencePrompt(content: PostContent, format: PostFormat, brand: Brand, refs: References, variety: Variety): string {
  const divisor = gcd(format.width, format.height);
  const aspect = `${format.width / divisor}:${format.height / divisor}`;
  const kind = formatKindOfSize(format.width, format.height);
  const logoPos = LOGO_POSITION_TEXT[logoPositionFor(brand, kind)];
  const safe =
    format.safeTop || format.safeBottom
      ? `Mantenha textos e logo fora das faixas de ${format.safeTop}px no topo e ${format.safeBottom}px no rodapé (a interface do app cobre essas áreas).`
      : '';
  const recent = variety.recent.map((p) => `"${p.titulo}" (${p.cena})`).join('; ');
  const logoCount = refs.logos.length;

  return [
    `Crie a ARTE FINAL COMPLETA de um post de ${NETWORK_LABELS[format.network]} (${format.label}, ${format.width}×${format.height}px, proporção ${aspect}) para a marca ${brand.nome}, pronta para publicar: a foto, TODOS os textos, os cards, os ícones e a logo já aplicados na própria imagem.`,
    '',
    'COMO USAR AS REFERÊNCIAS',
    `- As ${refs.refs.length} imagens "Referência" são posts REAIS já publicados pela marca${refs.otherKind ? ` (de outro formato, ${kind === 'story' ? 'feed' : 'story'}; adapte ao formato pedido)` : ''}. Aprenda com elas a linguagem visual: tipografia e pesos, cores, forma e cantos dos cards, estilo do destaque no título, ícones, desenho de fundo, tratamento da foto, e tamanho e posição da logo.`,
    '- NÃO copie nenhuma referência: não repita a cena, as pessoas, a foto, o texto nem o arranjo exato dos elementos. Crie uma composição NOVA, pensada para o tema deste post, variando a posição da foto, do título e dos cards em relação às referências, mas mantendo a mesma identidade visual.',
    logoCount
      ? `- ${logoCount === 1 ? 'A última imagem é a LOGO OFICIAL' : `As últimas ${logoCount} imagens são a LOGO OFICIAL`} da marca: aplique-a na arte sem redesenhar, sem trocar cores ou proporções e sem inventar outra.`
      : '- Nenhuma logo foi anexada: reproduza a logo como as referências mostram.',
    '',
    '1) FOTO / CENA (o assunto vem do tema deste post)',
    `${content.image_prompt.replace(/[.\s]+$/, '')}.`,
    variety.recent.length ? `Posts recentes da marca (não repita a cena nem a estrutura): ${recent}.` : '',
    '',
    '2) TEXTOS NA ARTE (escreva exatamente como abaixo, em português do Brasil, com a acentuação correta; não traduza, não invente e não acrescente nenhuma outra palavra)',
    ...artTextLines(content, brand),
    '',
    '3) LOGO',
    `Posição: ${logoPos}, em tamanho pequeno (cerca de 20 a 25% da largura da arte). ${brand.logoDescricao}`.trim(),
    safe,
    '',
    '4) DESENHO DE FUNDO',
    motifText(brand),
    '',
    '5) CORES E TIPOGRAFIA',
    `Cores: principal ${brand.corPrimaria}, destaque ${brand.corDestaque}, fundo claro ${brand.corFundo}, texto ${brand.corTexto}. Tipografia: ${brand.tipografia}`,
    brand.paleta ? `Paleta oficial (use somente estas cores):\n${brand.paleta}` : '',
    brand.elementos ? `Elementos que se repetem na marca: ${brand.elementos}` : '',
    brand.manual ? `Regras oficiais do manual de identidade (obrigatórias):\n${clip(brand.manual, 1500)}` : '',
    '',
    'NÃO FAÇA',
    `Não escreva texto além do informado; sem erros de ortografia; sem logo diferente da oficial; sem marca d'água. ${brand.evitar}`.trim()
  ]
    .filter((line, i, all) => line !== '' || (all[i - 1] !== '' && i > 0))
    .join('\n');
}

/**
 * Gera a arte completa com referências e confere o texto escrito nela. Lança RefArtError (ou o erro do Gemini)
 * quando não dá certo, para o chamador cair para o modo por template.
 */
export async function generateFullArt(content: PostContent, format: PostFormat, brand: Brand, variety: Variety): Promise<FullArt> {
  const kind = formatKindOfSize(format.width, format.height);
  const refs = await pickReferences(kind);
  if (!refs) throw new RefArtError('Não há posts de exemplo guardados. Use "Analisar novos posts" na Identidade visual para guardá-los.');

  const prompt = buildReferencePrompt(content, format, brand, refs, variety);
  const names = refs.refs.map((r) => r.label);
  console.log(`Arte com referências: enviando ${refs.refs.length} referência(s) e ${refs.logos.length} logo(s) ao Gemini.`);
  console.log('Prompt da arte com referências:', prompt);

  const art = await generateArtWithReferences({ prompt, refs, aspectRatio: format.imagenRatio });

  const { plain } = splitTitle(content.titulo);
  const expected = { titulo: [plain], outros: [content.eyebrow, content.subtitulo, ...content.itens, content.cta].filter(Boolean) };
  const allowed = [brand.nome, brand.subMarcas, brand.site, brand.instagram, brand.cta];

  let warning: string | undefined;
  try {
    const check = compareArtText(await readArtText(art.dataUrl), expected, allowed);
    if (!check.ok) throw new RefArtError(`o texto da arte saiu errado, ${check.problem}`);
  } catch (err) {
    if (err instanceof RefArtError) throw err;
    console.warn('Não foi possível conferir o texto da arte:', err);
    warning = 'Não consegui conferir automaticamente o texto escrito na arte. Leia com atenção antes de publicar.';
  }

  return {
    url: art.dataUrl,
    provider: `Gemini (arte completa, ${refs.refs.length} ${refs.refs.length === 1 ? 'referência' : 'referências'})`,
    prompt,
    refCount: refs.refs.length,
    refNames: names,
    warning
  };
}
