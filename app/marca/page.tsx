'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ACTIONS,
  ACTION_BTN,
  CAL_TOOL,
  CAL_TOOL_QUIET,
  CARD,
  ERROR,
  EYEBROW,
  FACE,
  FACE_PILL,
  HINT,
  LEAD,
  MASTHEAD,
  MASTHEAD_H1,
  NOTICE_OK,
  PICK,
  PICK_INPUT,
  PN_EYEBROW,
  Q,
  SHELL,
  btn
} from '@/app/_conta/estilos';
import BrandModal from '@/components/BrandModal';
import ComeceAqui from '@/components/ComeceAqui';
import {
  FORMAT_KIND_LABELS,
  HIGHLIGHT_LABELS,
  LAYOUT_LABELS,
  LOGO_POSITION_LABELS,
  MOTIF_LABELS,
  formatKindOfSize,
  layoutsFor,
  type Brand,
  type ColorKey,
  type FormatKind
} from '@/lib/brand';
import { cropToPng, dominantColors, fileToJpeg, thumbnailJpeg, type LogoBox } from '@/lib/image-tools';
import { isPdf, renderPdfPages } from '@/lib/pdf-tools';
import { resetBrand, saveBrand, useBrand, useBrandConfigured, useBrandStatus } from '@/lib/use-brand';
import { errorFrom, readKeepAliveJson } from '@/lib/api-client';
import { useProviders } from '@/lib/use-providers';
import { MAX_SAMPLES_PER_KIND, SAMPLE_KINDS, SAMPLE_KIND_LABELS, SAMPLE_MAX_SIDE, type SampleInput } from '@/lib/samples';
import { clearSampleCounts, saveSamples, useSampleCounts } from '@/lib/use-samples';

type Provider = 'claude' | 'openai' | 'gemini';

const PROVIDERS: { id: Provider; label: string }[] = [
  { id: 'claude', label: 'Claude' },
  { id: 'openai', label: 'OpenAI' },
  { id: 'gemini', label: 'Gemini' }
];

const MAX_IMAGES = 12;

interface Upload {
  id: string;
  /** Nome do arquivo de origem. */
  name: string;
  /** Texto curto para a miniatura (ex.: "pág. 3"). */
  caption: string;
  /** Post publicado ou página de um manual de identidade visual. */
  origem: 'post' | 'manual';
  /** Feed ou story (só vale para posts). Detectado pela proporção; a pessoa pode trocar. */
  formato: FormatKind;
  dataUrl: string;
}

interface Draft {
  brand: Brand;
  notes: string[];
  source: string;
  /** Referências (miniaturas) dos arquivos analisados; só vão para o banco quando a pessoa salva. */
  samples: SampleInput[];
}

/** Escolhe até `max` itens espalhados pela lista inteira, para a amostra não ser só os primeiros arquivos. */
function spread<T>(items: T[], max: number): T[] {
  if (items.length <= max) return items;
  return Array.from({ length: max }, (_, i) => items[Math.floor((i * items.length) / max)]);
}

/** Reduz os arquivos enviados a poucas miniaturas por tipo (feed, story, manual) para usar de referência. */
async function buildSamples(uploads: Upload[]): Promise<SampleInput[]> {
  const samples: SampleInput[] = [];
  for (const tipo of SAMPLE_KINDS) {
    const ofKind = uploads.filter((u) => (u.origem === 'manual' ? 'manual' : u.formato) === tipo);
    for (const u of spread(ofKind, MAX_SAMPLES_PER_KIND)) {
      const thumb = await thumbnailJpeg(u.dataUrl, SAMPLE_MAX_SIDE);
      const nome = u.origem === 'manual' ? `${u.name}, ${u.caption}` : u.name;
      samples.push({ tipo, nome: nome.slice(0, 120), largura: thumb.width, altura: thumb.height, image: thumb.base64 });
    }
  }
  return samples;
}

const SWATCHES: { key: ColorKey; label: string }[] = [
  { key: 'corPrimaria', label: 'Principal' },
  { key: 'corDestaque', label: 'Destaque' },
  { key: 'corFundo', label: 'Fundo' },
  { key: 'corTexto', label: 'Texto' }
];

interface PaletteColor {
  name: string;
  hex: string;
  use: string;
}

/** Lê a paleta oficial ("Nome #RRGGBB (uso)", uma por linha); sem ela, mostra as quatro cores da arte. */
function parsePalette(brand: Brand): PaletteColor[] {
  const parsed: PaletteColor[] = [];
  for (const line of brand.paleta.split('\n')) {
    const m = /^(.*?)\s*(#[0-9a-fA-F]{6})\s*(?:\((.*)\))?\s*$/.exec(line.trim());
    if (m) parsed.push({ name: m[1].trim() || 'Cor', hex: m[2].toUpperCase(), use: (m[3] ?? '').trim() });
  }
  if (parsed.length) return parsed;
  return SWATCHES.map((sw) => ({ name: sw.label, hex: brand[sw.key].toUpperCase(), use: '' }));
}

// Painel da identidade: faixa da marca, cartões (cores, layouts, estilo), prévia e envio de posts.
const BOARD_H = 'mb-3.5 font-mono text-[0.75rem] font-medium tracking-[0.08em] uppercase text-muted';
const BOARD_NAME_P = 'max-w-[60ch] mt-1 text-[0.9375rem] opacity-90';
const LAYOUT_LI = 'grid gap-0.5 pl-3.5 border-l-2 border-(color:--pop-fill)';
const LAYOUT_SUB_H = 'mb-2 text-[0.8125rem] font-normal text-muted';
const FACT = 'grid gap-0.5 py-2.5';
const FACT_WIDE_FIRST = 'grid gap-0.5 col-span-full pt-4 pb-2.5 border-t border-line';
const FACT_WIDE = 'grid gap-0.5 col-span-full pt-0 pb-2.5';
const FACT_DD = 'text-[0.9375rem]';
const THUMB_BTN = 'absolute top-1 right-1 h-[26px] w-[26px] rounded-full bg-[rgba(11,19,43,0.82)] text-white text-[1rem] leading-none cursor-pointer';

const hexagon = (cx: number, cy: number, r: number) =>
  [0, 1, 2, 3, 4, 5]
    .map((i) => {
      const a = (Math.PI / 180) * (60 * i - 30);
      return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
    })
    .join(' ');

/** Desenho de fundo da faixa da marca: usa o motivo da própria identidade (hexágonos, círculos ou nada). */
function BoardPattern({ kind }: { kind: Brand['motivo'] }) {
  if (kind === 'nenhum' || kind === 'grade') return null;
  return (
    <svg className="absolute inset-0 h-full w-full fill-on-brand [fill-opacity:0.09] pointer-events-none" viewBox="0 0 600 240" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
      {kind === 'hexagonos' ? (
        <>
          <polygon points={hexagon(470, 60, 118)} />
          <polygon points={hexagon(574, 214, 118)} />
          <polygon points={hexagon(366, 214, 118)} />
        </>
      ) : (
        <>
          <circle cx="500" cy="90" r="120" />
          <circle cx="400" cy="230" r="90" />
        </>
      )}
    </svg>
  );
}

// Prévia do post dentro do par Feed/Story: ocupa a largura da coluna (a proporção vem do style).
const FIGCAPTION = 'mt-1.5 text-[0.8125rem] font-[650] text-muted';
const SAMPLE = 'block w-full max-w-none border border-line rounded-lg aspect-[4/5] object-cover bg-accent-wash';

/** Arte de exemplo montada com a identidade salva, para a pessoa ver o resultado do aprendizado. */
function SamplePreview({ brand, formato, kind }: { brand: Brand; formato: string; kind: FormatKind }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const key = JSON.stringify(brand);

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | null = null;

    fetch('/api/og', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        formato,
        layout: layoutsFor(brand, kind)[0].tipo,
        eyebrow: 'DATA COMEMORATIVA',
        titulo: 'Seu título com **destaque**',
        subtitulo: 'Frase de apoio que reforça a mensagem da marca.',
        itens: ['Primeiro item', 'Segundo item', 'Terceiro item'],
        cta: brand.cta,
        brand
      }),
      signal: controller.signal
    })
      .then(async (res) => {
        if (!res.ok) throw new Error();
        objectUrl = URL.createObjectURL(await res.blob());
        setUrl(objectUrl);
        setFailed(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
    // brand é lido pela chave serializada para não refazer a prévia à toa
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const ratio = kind === 'story' ? '9 / 16' : '4 / 5';
  if (failed) return <p className={HINT}>Não foi possível montar a prévia agora.</p>;
  if (!url) return <div className={`${SAMPLE} animate-[pulse_1.2s_ease-in-out_infinite]`} style={{ aspectRatio: ratio }} aria-busy="true" />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={SAMPLE}
      style={{ aspectRatio: ratio }}
      src={url}
      alt={`Arte de exemplo de ${FORMAT_KIND_LABELS[kind].toLowerCase()} com a identidade visual salva`}
    />
  );
}

export default function BrandPage() {
  const saved = useBrand();
  const configured = useBrandConfigured();
  const { status: brandStatus } = useBrandStatus();
  const loadingBrand = brandStatus === 'loading';
  const available = useProviders();
  const sampleCounts = useSampleCounts();

  const [uploads, setUploads] = useState<Upload[]>([]);
  const [provider, setProvider] = useState<Provider>('claude');
  const [reading, setReading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [wantsUpload, setWantsUpload] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
    };
  }, []);

  const activeProvider: Provider = available[provider]
    ? provider
    : (PROVIDERS.find((p) => available[p.id])?.id ?? provider);
  const palette = parsePalette(saved);
  const feedCount = uploads.filter((u) => u.origem === 'post' && u.formato === 'feed').length;
  const storyCount = uploads.filter((u) => u.origem === 'post' && u.formato === 'story').length;
  const pageCount = uploads.filter((u) => u.origem === 'manual').length;
  const showUpload = !loadingBrand && (!configured || wantsUpload);
  const busy = reading || analyzing;

  function flash(message: string) {
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    setNotice(message);
    noticeTimer.current = setTimeout(() => setNotice(null), 4000);
  }

  async function addFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);
    setReading(true);
    try {
      let room = MAX_IMAGES - uploads.length;
      if (room <= 0) {
        setError(`Use no máximo ${MAX_IMAGES} imagens por análise (cada página de PDF conta como uma).`);
        return;
      }

      const loaded: Upload[] = [];
      const skipped: string[] = [];
      let cut = '';

      let leftOut = 0;
      for (const file of files) {
        if (room <= 0) {
          leftOut += 1;
          continue;
        }
        const id = `${file.name}-${file.size}-${file.lastModified}`;

        if (isPdf(file)) {
          const { pages, total } = await renderPdfPages(file, room);
          for (const page of pages) {
            loaded.push({ id: `${id}-p${page.page}-${Math.random()}`, name: file.name, caption: `pág. ${page.page}`, origem: 'manual', formato: 'feed', dataUrl: page.dataUrl });
          }
          room -= pages.length;
          if (total > pages.length) cut = `${file.name}: só as ${pages.length} primeiras de ${total} páginas foram lidas.`;
        } else if (file.type.startsWith('image/')) {
          const img = await fileToJpeg(file);
          loaded.push({
            id: `${id}-${Math.random()}`,
            name: file.name,
            caption: '',
            origem: 'post',
            formato: formatKindOfSize(img.width, img.height),
            dataUrl: img.dataUrl
          });
          room -= 1;
        } else {
          skipped.push(file.name);
        }
      }

      if (loaded.length === 0) {
        setError('Escolha imagens (JPG, PNG ou WebP) ou um manual em PDF.');
        return;
      }
      setUploads((current) => [...current, ...loaded]);
      const notes = [
        skipped.length ? `Ignorei: ${skipped.join(', ')} (formato não aceito).` : '',
        leftOut ? `${leftOut} ${leftOut === 1 ? 'arquivo não coube' : 'arquivos não couberam'} no limite de ${MAX_IMAGES} imagens. Remova algumas e envie de novo.` : '',
        cut
      ].filter(Boolean);
      if (notes.length) setError(notes.join(' '));
    } catch {
      setError('Não foi possível ler um dos arquivos. Se for um PDF, confira se ele abre normalmente e não tem senha.');
    } finally {
      setReading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function analyze() {
    if (uploads.length === 0 || busy) return;
    setError(null);
    setAnalyzing(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const urls = uploads.map((u) => u.dataUrl);
      const cores = await dominantColors(urls);

      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imagens: urls,
          origens: uploads.map((u) => u.origem),
          formatos: uploads.map((u) => u.formato),
          nomes: uploads.map((u) => (u.origem === 'manual' ? `${u.name}, ${u.caption}` : u.name)),
          cores,
          provider: activeProvider
        }),
        signal: controller.signal
      });
      if (!res.ok) throw new Error(await errorFrom(res, 'Não foi possível analisar os posts.'));
      const data = await readKeepAliveJson<{ perfil: Brand; logoBox: LogoBox | null; observacoes: string[]; usedProvider: string }>(
        res,
        'Não foi possível analisar os posts.'
      );

      let logo = '';
      const box = data.logoBox;
      const source = box ? urls[box.imagem - 1] : undefined;
      if (box && source) {
        try {
          logo = await cropToPng(source, box);
        } catch {
          // sem recorte: a pessoa envia a logo no modal
        }
      }

      const notes = [...data.observacoes];
      if (!logo) notes.push('Não consegui recortar a logo. Envie o arquivo da logo no passo "Logo".');

      // Ao reanalisar, o que a pessoa já preencheu à mão e a análise não traz não se perde.
      // E só se troca o padrão do tipo de post que foi enviado: stories sozinhos não apagam os layouts do feed,
      // e posts de feed sozinhos não apagam os de story.
      const sentFeed = uploads.some((u) => u.origem === 'post' && u.formato === 'feed');
      const sentStory = uploads.some((u) => u.origem === 'post' && u.formato === 'story');
      const found = data.perfil;
      const storyFound = found.layoutsStory.length ? found.layoutsStory : sentStory && !sentFeed ? found.layouts : [];
      const storyLogoFound = found.layoutsStory.length ? found.logoPosicaoStory : found.logoPosicao;

      const merged: Brand = configured
        ? {
            ...found,
            logo: logo || saved.logo,
            logoClara: saved.logoClara,
            conhecimento: saved.conhecimento,
            hashtags: saved.hashtags,
            instagram: found.instagram || saved.instagram,
            site: found.site || saved.site,
            layouts: sentFeed || !sentStory ? found.layouts : saved.layouts,
            logoPosicao: sentFeed || !sentStory ? found.logoPosicao : saved.logoPosicao,
            layoutsStory: storyFound.length ? storyFound : saved.layoutsStory,
            logoPosicaoStory: storyFound.length ? storyLogoFound : saved.logoPosicaoStory,
            paleta: found.paleta || saved.paleta,
            manual: found.manual || saved.manual
          }
        : { ...found, logo };
      let samples: SampleInput[] = [];
      try {
        samples = await buildSamples(uploads);
      } catch {
        notes.push('Não consegui guardar as miniaturas dos posts como referência; a identidade será salva sem elas.');
      }
      setDraft({ brand: merged, notes, source: `Analisado por ${data.usedProvider}`, samples });
    } catch (err) {
      if (controller.signal.aborted) return;
      setError(
        err instanceof TypeError
          ? 'Não foi possível falar com o servidor. Verifique a conexão e tente de novo.'
          : err instanceof Error
            ? err.message
            : 'Erro desconhecido.'
      );
    } finally {
      if (abortRef.current === controller) setAnalyzing(false);
    }
  }

  async function handleSave(brand: Brand) {
    const samples = draft?.samples ?? [];
    const failure = await saveBrand(brand);
    setDraft(null);
    if (failure) {
      setError(failure);
      return;
    }
    const samplesFailure = await saveSamples(samples);
    setUploads([]);
    setWantsUpload(false);
    if (samplesFailure) {
      setError(`A identidade foi salva, mas as referências visuais não: ${samplesFailure}`);
      return;
    }
    flash('Identidade visual salva. Os próximos posts já seguem este padrão.');
  }

  async function handleReset() {
    if (!window.confirm('Voltar a identidade visual para o padrão? A identidade salva, inclusive a logo, será apagada.')) return;
    const failure = await resetBrand();
    if (failure) setError(failure);
    else {
      clearSampleCounts();
      flash('Identidade restaurada para o padrão.');
    }
  }

  return (
    <main className={SHELL}>
      <header className={`${MASTHEAD} flex flex-wrap items-end justify-between gap-x-6 gap-y-4`}>
        <div>
          <p className={EYEBROW}>Marca</p>
          <h1 className={MASTHEAD_H1}>Identidade visual</h1>
          <p className={LEAD}>
            Envie posts que a empresa já publicou. A IA analisa o padrão (logo, cores, layout, estilo das imagens e tom do
            texto) e passa a criar novos posts iguais, a partir só do tema.
          </p>
        </div>
        {configured && !wantsUpload && (
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btn('quiet', CAL_TOOL, CAL_TOOL_QUIET)} onClick={() => setWantsUpload(true)}>
              Analisar novos posts
            </button>
            <button type="button" className={btn('quiet', CAL_TOOL, CAL_TOOL_QUIET)} onClick={handleReset}>
              Restaurar padrão
            </button>
            <button
              type="button"
              className={btn('primary', CAL_TOOL)}
              onClick={() => setDraft({ brand: saved, notes: [], source: '', samples: [] })}
            >
              Editar identidade
            </button>
          </div>
        )}
      </header>

      <div className="mb-6">
        <ComeceAqui atual="marca" />
      </div>

      {loadingBrand && (
        <p className={HINT} role="status">
          Carregando a identidade visual…
        </p>
      )}

      {notice && (
        <p className={NOTICE_OK} role="status">
          {notice}
        </p>
      )}

      {configured && !wantsUpload && (
        <section className="flex flex-col gap-8" aria-labelledby="board-title">
          <div className="relative flex flex-wrap items-center gap-x-8 gap-y-5 px-7 py-6 overflow-hidden rounded-[18px] border border-[color-mix(in_srgb,var(--brand)_55%,transparent)] bg-[linear-gradient(100deg,color-mix(in_srgb,var(--brand)_42%,#0a0a0b)_0%,color-mix(in_srgb,var(--brand)_30%,#0a0a0b)_100%)] text-[#f4f4f6]">
            <BoardPattern kind={saved.motivo} />
            <div className="relative grid place-items-center min-w-[150px] max-w-[260px] px-5 py-3.5 rounded-[14px] bg-white text-(color:--brand-ink) text-[1.25rem] font-extrabold has-[img[data-on-brand=true]]:p-0 has-[img[data-on-brand=true]]:bg-transparent">
              {saved.logoClara || saved.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  className="block max-h-14 max-w-full object-contain"
                  src={saved.logoClara || saved.logo}
                  alt={`Logo de ${saved.nome}`}
                  data-on-brand={!!saved.logoClara}
                />
              ) : (
                <span>{saved.nome}</span>
              )}
            </div>
            <div className="relative flex-[1_1_280px] min-w-0">
              <h2 id="board-title" className="font-display text-[1.375rem] font-semibold leading-[1.1] tracking-[-0.02em]">
                {saved.nome}
              </h2>
              {saved.segmento && <p className={BOARD_NAME_P}>{saved.segmento}</p>}
              {saved.subMarcas && <p className={BOARD_NAME_P}>Sub-marcas: {saved.subMarcas}</p>}
            </div>
          </div>

          <div className="grid items-start gap-9 min-[1100px]:grid-cols-12 min-[1100px]:items-stretch">
            <div className="flex flex-col gap-8 min-w-0 min-[1100px]:contents">
              <section className={`${CARD} min-[1100px]:col-span-7 min-[1100px]:order-1`} aria-labelledby="palette-title">
                <h3 id="palette-title" className={BOARD_H}>
                  Cores
                </h3>
                <ul className="grid grid-cols-3 gap-4 [@media(max-width:639px)]:grid-cols-2">
                  {palette.map((c) => (
                    <li key={`${c.name}-${c.hex}`} className="grid content-start gap-0.5 [@media(max-width:639px)]:min-w-0 [@media(max-width:639px)]:*:[overflow-wrap:anywhere]">
                      <span className="h-20 mb-2.5 border border-[color-mix(in_srgb,var(--ink)_12%,transparent)] rounded-xl" style={{ background: c.hex }} />
                      <strong className="text-[0.9375rem] font-medium">{c.name}</strong>
                      <code className="[font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace] text-[0.8125rem] text-muted">{c.hex}</code>
                      {c.use && <small className="leading-[1.3] text-muted">{c.use}</small>}
                    </li>
                  ))}
                </ul>
              </section>

              <section className={`${CARD} min-[1100px]:col-span-6 min-[1100px]:order-3`} aria-labelledby="layouts-title">
                <h3 id="layouts-title" className={BOARD_H}>
                  Layouts
                </h3>
                <div className="grid gap-5 min-[700px]:grid-cols-[1fr_1fr]">
                  <div>
                    <h4 className={LAYOUT_SUB_H}>Feed</h4>
                    <ul className="grid gap-4">
                      {saved.layouts.map((l) => (
                        <li key={l.tipo} className={LAYOUT_LI}>
                          <strong className="text-[0.9375rem] font-medium">{LAYOUT_LABELS[l.tipo]}</strong>
                          <span className="text-[0.8125rem] text-muted">{l.quando || 'Sem descrição de uso.'}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4 className={LAYOUT_SUB_H}>Story</h4>
                    {saved.layoutsStory.length > 0 ? (
                      <ul className="grid gap-4">
                        {saved.layoutsStory.map((l) => (
                          <li key={l.tipo} className={LAYOUT_LI}>
                            <strong className="text-[0.9375rem] font-medium">{LAYOUT_LABELS[l.tipo]}</strong>
                            <span className="text-[0.8125rem] text-muted">{l.quando || 'Sem descrição de uso.'}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className={HINT}>
                        Nenhum story foi analisado, então os stories usam os layouts do feed. Use “Analisar novos posts” e
                        envie alguns stories.
                      </p>
                    )}
                  </div>
                </div>
              </section>

              <section className={`${CARD} min-[1100px]:col-span-6 min-[1100px]:order-4`} aria-labelledby="style-title">
                <h3 id="style-title" className={BOARD_H}>
                  Estilo
                </h3>
                <dl className="grid grid-cols-2 gap-x-6 gap-y-5">
                  <div className={FACT}>
                    <dt className={PN_EYEBROW}>Desenho de fundo</dt>
                    <dd className={FACT_DD}>{MOTIF_LABELS[saved.motivo]}</dd>
                  </div>
                  <div className={FACT}>
                    <dt className={PN_EYEBROW}>Destaque no título</dt>
                    <dd className={FACT_DD}>{HIGHLIGHT_LABELS[saved.destaqueEstilo]}</dd>
                  </div>
                  <div className={FACT}>
                    <dt className={PN_EYEBROW}>Logo no post</dt>
                    <dd className={FACT_DD}>
                      Feed: {LOGO_POSITION_LABELS[saved.logoPosicao]}
                      {saved.layoutsStory.length > 0 && <>. Story: {LOGO_POSITION_LABELS[saved.logoPosicaoStory]}</>}
                    </dd>
                  </div>
                  <div className={FACT}>
                    <dt className={PN_EYEBROW}>Referências da IA</dt>
                    <dd className={FACT_DD}>
                      {SAMPLE_KINDS.some((k) => sampleCounts[k] > 0)
                        ? `Guardadas: ${SAMPLE_KINDS.filter((k) => sampleCounts[k] > 0)
                            .map((k) => `${sampleCounts[k]} ${SAMPLE_KIND_LABELS[k]}`)
                            .join(', ')}. A IA de imagem usa algumas delas para criar a arte completa.`
                        : 'Nenhuma guardada ainda. Use “Analisar novos posts” para a IA aprender com a arte dos seus posts.'}
                    </dd>
                  </div>
                  <div data-wide="true" className={FACT_WIDE_FIRST}>
                    <dt className={PN_EYEBROW}>Tom de voz</dt>
                    <dd className={FACT_DD}>{saved.tomDeVoz}</dd>
                  </div>
                  <div data-wide="true" className={FACT_WIDE}>
                    <dt className={PN_EYEBROW}>Estilo das imagens</dt>
                    <dd className={FACT_DD}>{saved.estiloImagem}</dd>
                  </div>
                  {saved.manual && (
                    <div data-wide="true" className={FACT_WIDE}>
                      <dt className={PN_EYEBROW}>Manual de identidade</dt>
                      <dd className={FACT_DD}>Lido e salvo ({saved.manual.length} caracteres). Edite em “Editar identidade”.</dd>
                    </div>
                  )}
                </dl>
              </section>

              <p className={`${HINT} min-[1100px]:col-[1/-1] min-[1100px]:order-5`}>
                Guardada no banco, na conta da empresa. Quem entra no painel em outro computador ou navegador vê a mesma identidade. As prévias usam texto e foto de exemplo; no post de verdade a IA escreve o texto e gera a foto.
              </p>
            </div>

            <aside className={`${CARD} sticky top-[calc(var(--topbar-h)+12px)] min-[1100px]:static min-[1100px]:col-span-5 min-[1100px]:order-2`} aria-labelledby="sample-title">
              <h3 id="sample-title" className={BOARD_H}>
                Como um post fica
              </h3>
              <div className="flex items-start gap-4">
                <figure className="w-32">
                  <SamplePreview brand={saved} formato="instagram-feed-retrato" kind="feed" />
                  <figcaption className={FIGCAPTION}>Feed</figcaption>
                </figure>
                <figure className="w-[92px]">
                  <SamplePreview brand={saved} formato="instagram-story" kind="story" />
                  <figcaption className={FIGCAPTION}>Story{saved.layoutsStory.length === 0 ? ' (padrão do feed)' : ''}</figcaption>
                </figure>
              </div>
            </aside>
          </div>
        </section>
      )}

      {showUpload && (
        <section className={`${CARD} flex flex-col gap-5 max-w-[760px] p-7`} aria-labelledby="upload-title">
          <h2 id="upload-title" className={Q}>
            {configured ? 'Analisar novos posts' : 'Comece enviando alguns posts da empresa'}
          </h2>
          <p className={HINT}>
            Envie de 3 a 8 posts já publicados, de preferência de temas diferentes e em boa resolução. Misture posts de feed e <strong>stories</strong>: a IA aprende o padrão de cada um separadamente. Ela reconhece o tipo pela proporção da imagem, e você pode trocar clicando na etiqueta &quot;Feed&quot;/&quot;Story&quot; de cada miniatura. Se a empresa tem um{' '}
            <strong>manual de identidade visual em PDF</strong>, envie também: as regras dele (cores oficiais, fontes, uso da
            logo) valem mais que os posts e ficam salvas na identidade. Os arquivos em si não ficam guardados, mas ao salvar a
            identidade guardamos miniaturas de até {MAX_SAMPLES_PER_KIND} posts de feed, {MAX_SAMPLES_PER_KIND} stories e{' '}
            {MAX_SAMPLES_PER_KIND} páginas do manual: a IA de imagem usa algumas delas como referência visual para criar a
            arte completa de cada post.
          </p>

          <label
            className="flex flex-col items-center gap-1 px-5 py-8 border-2 border-dashed border-line-strong rounded-[14px] text-center cursor-pointer hover:border-accent-text hover:bg-accent-wash focus-within:border-accent-text focus-within:bg-accent-wash data-[busy=true]:cursor-progress"
            data-busy={reading}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void addFiles(e.dataTransfer.files);
            }}
          >
            <input
              className="absolute h-px w-px opacity-0"
              ref={fileRef}
              type="file"
              accept="image/*,application/pdf,.pdf"
              multiple
              disabled={busy || uploads.length >= MAX_IMAGES}
              onChange={(e) => void addFiles(e.target.files)}
            />
            <strong>{reading ? 'Lendo os arquivos…' : 'Escolha os posts e o manual (PDF) ou arraste para cá'}</strong>
            <span className="text-[0.875rem] text-muted">
{feedCount} de feed · {storyCount} stories · {pageCount} páginas de manual (limite de {MAX_IMAGES} imagens)
            </span>
          </label>

          {uploads.length > 0 && (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-2.5">
              {uploads.map((u) => (
                <li key={u.id} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="block w-full aspect-square object-cover border border-line rounded-lg" src={u.dataUrl} alt={`${u.origem === 'manual' ? 'Página do manual' : 'Post enviado'}: ${u.name} ${u.caption}`} />
                  {u.origem === 'manual' ? (
                    <span className="absolute left-1 bottom-1 px-[7px] py-px rounded-[999px] bg-[rgba(11,19,43,0.82)] text-white text-[0.6875rem] font-[650]">Manual · {u.caption}</span>
                  ) : (
                    <button
                      type="button"
                      className={`${THUMB_BTN} left-1 bottom-1 px-2 py-px font-bold data-[kind=story]:bg-pop data-[kind=story]:text-on-pop`}
                      data-kind={u.formato}
                      disabled={busy}
                      aria-label={`${u.name}: ${FORMAT_KIND_LABELS[u.formato]}. Clique para trocar.`}
                      onClick={() =>
                        setUploads((cur) =>
                          cur.map((x) => (x.id === u.id ? { ...x, formato: x.formato === 'story' ? 'feed' : 'story' } : x))
                        )
                      }
                    >
                      {FORMAT_KIND_LABELS[u.formato]}
                    </button>
                  )}
                  <button
                    type="button"
                    className={THUMB_BTN}
                    aria-label={`Remover ${u.name}`}
                    disabled={busy}
                    onClick={() => setUploads((cur) => cur.filter((x) => x.id !== u.id))}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}

          <fieldset className="min-w-0">
            <legend className={Q}>Qual IA faz a análise?</legend>
            <div className="flex flex-wrap gap-2">
              {PROVIDERS.map((p) => (
                <label key={p.id} className={PICK}>
                  <input
                    className={PICK_INPUT}
                    type="radio"
                    name="analise"
                    value={p.id}
                    checked={activeProvider === p.id}
                    disabled={busy || !available[p.id]}
                    onChange={() => setProvider(p.id)}
                  />
                  <span className={`${FACE} ${FACE_PILL}`}>{available[p.id] ? p.label : `${p.label} (sem chave)`}</span>
                </label>
              ))}
            </div>
            <p className={HINT}>Se esse modelo falhar, o próximo disponível assume.</p>
          </fieldset>

          {error && (
            <p role="alert" className={ERROR}>
              {error}
            </p>
          )}

          <div className={ACTIONS}>
            <button
              type="button"
              className={btn('primary', ACTION_BTN)}
              onClick={analyze}
              aria-disabled={uploads.length === 0 || busy}
              disabled={uploads.length === 0 || busy}
            >
              {analyzing ? 'Analisando os posts…' : 'Analisar posts'}
            </button>
            {configured && (
              <button type="button" className={btn('quiet', ACTION_BTN)} disabled={busy} onClick={() => setWantsUpload(false)}>
                Voltar
              </button>
            )}
          </div>
          {analyzing && (
            <p className={HINT} role="status">
              A IA está olhando cada post, em detalhes. Isso leva de 20 a 60 segundos.
            </p>
          )}
        </section>
      )}

      {draft && (
        <BrandModal
          initial={draft.brand}
          notes={draft.notes}
          source={draft.source}
          onSave={handleSave}
          onCancel={() => setDraft(null)}
        />
      )}
    </main>
  );
}
