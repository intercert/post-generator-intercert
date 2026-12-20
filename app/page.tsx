'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { DEFAULT_FORMAT_ID, DEFAULT_NETWORK, NETWORK_LABELS, getFormat, getNetwork, type NetworkId, type PostFormat } from '@/lib/formats';
import { ICON_SPARKLE } from '@/components/nav-icons';
import { useBrand, useBrandConfigured, useBrandStatus } from '@/lib/use-brand';
import { useProviders } from '@/lib/use-providers';
import { useSampleCounts } from '@/lib/use-samples';
import type { ArtMode } from '@/lib/samples';
import { entryKey, entryTopic, needsWork, parseISO, parseSlot, toISO } from '@/lib/calendar';
import { setEntryStatus, useCalendar } from '@/lib/use-calendar';
import { savePost, updatePostCaption, usePostDetail, useSavedPosts } from '@/lib/post-store';
import { useQueryParam } from '@/lib/use-query-param';
import { useToday } from '@/lib/use-today';
import './criar-post.css';
import { cn } from '@/lib/utils';
import { PROVIDERS, STEP_MESSAGES } from './_home/constants';
import DayCard from './_home/DayCard';
import { ImageFailedError, requestPost, toGeneratedPost, toSavePayload } from './_home/generate-request';
import ImageFailureBlock from './_home/ImageFailureBlock';
import BrandReview from './_home/BrandReview';
import CaptionPane from './_home/CaptionPane';
import FormatPicker from './_home/FormatPicker';
import MoreOptions from './_home/MoreOptions';
import PendingStrip from './_home/PendingStrip';
import ProviderPicker from './_home/ProviderPicker';
import PublishBlock from './_home/PublishBlock';
import ReusePanel from './_home/ReusePanel';
import { applySuggestion, buildReviewPost, reviewExtraOf, type ReviewExtra } from './_home/review-view';
import Stage from './_home/Stage';
import TopicBlock from './_home/TopicBlock';
import { useBrandReview } from './_home/use-brand-review';
import type { ReviewPoint } from '@/lib/agents/brand-review-types';
import type { CopyState, FailedPostText, GeneratedPost, Provider, Step } from './_home/types';
import {
  CP_BTN_GENERATE,
  CP_CARD,
  CP_ERROR,
  CP_GENERATE_NOTE,
  CP_HINT,
  CP_MONO_LABEL,
  CP_NOTE,
  CP_PREVIEW,
  CP_PUBLISH,
  CP_TITLE
} from './_home/styles';

/** Indicador de espera do botão de gerar (gira só para quem não pediu menos movimento). */
const SPINNER =
  'size-[1em] border-2 border-current border-r-transparent rounded-full text-accent-text motion-safe:animate-[spin_0.8s_linear_infinite]';


/** Marca de tempo para nomear o arquivo baixado. */
function timestamp(): number {
  return Date.now();
}


export default function GeneratorPage() {
  const brand = useBrand();
  const brandConfigured = useBrandConfigured();
  const { status: brandStatus } = useBrandStatus();
  const available = useProviders();
  // Dia do calendário que abriu esta tela (?data=AAAA-MM-DD); tema e objetivo vêm dele até a pessoa editar
  // e a posição dele no dia (?pos=1 ou 2): cada data aceita até 2 posts
  const dataParam = useQueryParam('data');
  const slot = parseSlot(useQueryParam('pos')) ?? 1;
  // Vindo de um pedido à agência (/pedidos), o texto que o Redator escreveu preenche o tema e o direcionamento
  const temaParam = useQueryParam('tema');
  const objetivoParam = useQueryParam('objetivo');
  const calendar = useCalendar();
  const entry = dataParam ? calendar.find((e) => e.date === dataParam && e.slot === slot) : undefined;
  const today = useToday();
  // Posts que ainda pedem ação: os dos últimos 7 dias que ficaram para trás e os próximos
  const pending = (() => {
    const t = parseISO(today);
    if (!t) return [];
    const weekAgo = new Date(t.year, t.month, t.day - 7);
    const since = toISO(weekAgo.getFullYear(), weekAgo.getMonth(), weekAgo.getDate());
    return calendar.filter((e) => needsWork(e.status) && e.date >= since).slice(0, 3);
  })();
  const otherEntry = entry ? calendar.find((e) => e.date === entry.date && e.slot !== entry.slot) : undefined;
  const [topicDraft, setTopic] = useState<string | null>(null);
  const [objetivoDraft, setObjetivo] = useState<string | null>(null);
  const topic = topicDraft ?? (entry ? entryTopic(entry) || entry.objetivo : temaParam.slice(0, 300));
  const objetivo = objetivoDraft ?? entry?.objetivo ?? objetivoParam.slice(0, 300);

  // Post já gerado para este dia: reaparece ao voltar à tela
  const savedPosts = useSavedPosts();
  const savedForDay = entry ? savedPosts[entryKey(entry.date, entry.slot)] : undefined;
  const savedDetail = usePostDetail(entry?.date, entry?.slot, savedForDay?.savedAt);
  const savedFormat = savedForDay ? getFormat(savedForDay.formatId) : undefined;
  const restored: GeneratedPost | null =
    savedForDay && savedFormat
      ? {
          titulo: savedForDay.titulo,
          usedProvider: savedForDay.usedProvider,
          imageUrl: savedForDay.imageUrl,
          fileName: `post-${savedForDay.formatId}-${savedForDay.date}${savedForDay.slot > 1 ? `-${savedForDay.slot}` : ''}.png`,
          format: savedFormat,
          layout: savedForDay.layout,
          imageProvider: savedForDay.imageProvider,
          imageWarning: savedForDay.imageWarning,
          modoAviso: '',
          modo: 'template',
          imagePrompt: savedDetail?.imagePrompt ?? '',
          imageJson: savedDetail?.imageJson ?? '',
          postPrompt: savedDetail?.postPrompt ?? '',
          postJson: savedDetail?.postJson ?? '',
          brandJson: savedDetail?.brandJson ?? ''
        }
      : null;
  const [provider, setProvider] = useState<Provider>('openai');
  // Com posts de exemplo guardados, a arte com referências é o padrão; sem eles só o template funciona
  const sampleCounts = useSampleCounts();
  const hasSamples = sampleCounts.feed + sampleCounts.story > 0;
  const [artModeChoice, setArtModeChoice] = useState<ArtMode | null>(null);
  const artMode: ArtMode = hasSamples ? (artModeChoice ?? 'referencias') : 'template';
  const [networkId, setNetworkId] = useState<NetworkId>(DEFAULT_NETWORK);
  const [formatId, setFormatId] = useState(DEFAULT_FORMAT_ID);
  const [step, setStep] = useState<Step>('idle');
  const [generating, setGenerating] = useState<PostFormat | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GeneratedPost | null>(null);
  const [failedText, setFailedText] = useState<FailedPostText | null>(null);
  const [captionEdit, setCaption] = useState<string | null>(null);
  const [copyState, setCopyState] = useState<CopyState>('idle');

  // Revisão de marca do post mostrado: o parecer é de um dia só; ao trocar de dia ele volta ao começo
  const review = useBrandReview(`${entry?.date ?? ''}|${entry?.slot ?? ''}`);
  const reviewExtra = useRef<ReviewExtra | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const urlRef = useRef<string | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const current = result ?? restored;
  const caption = captionEdit ?? savedForDay?.legenda ?? '';

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      if (copyTimer.current) clearTimeout(copyTimer.current);
    };
  }, []);

  // Se a IA escolhida não tem chave no servidor, usa a primeira que tem
  const activeProvider: Provider = available[provider]
    ? provider
    : (PROVIDERS.find((p) => available[p.id])?.id ?? provider);

  const network = getNetwork(networkId);
  const selected = getFormat(formatId) ?? network.formats[0];
  const loading = step !== 'idle';
  const stepMessage =
    step === 'idle'
      ? ''
      : step === 'texto' && artMode === 'referencias'
        ? 'Escrevendo o texto e criando a arte com a IA (pode levar cerca de um minuto)…'
        : STEP_MESSAGES[step];
  const shown = generating ?? current?.format ?? selected;
  const hasSafeArea = shown.safeTop > 0 || shown.safeBottom > 0;
  const showEmpty = !loading && !current;
  const outdated = !loading && current !== null && current.format.id !== selected.id;

  function chooseNetwork(id: NetworkId) {
    const next = getNetwork(id);
    // Mantém o mesmo tipo de formato (ex.: Story → Story) quando a nova rede tem
    const sameLabel = next.formats.find((f) => f.label === selected.label);
    setNetworkId(id);
    setFormatId((sameLabel ?? next.formats[0]).id);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void generate();
  }

  async function generate() {
    if (loading) return;
    if (!topic.trim()) {
      setError('Escolha uma data comemorativa ou escreva o tema do post.');
      document.getElementById('topic')?.focus();
      return;
    }

    const format = selected;
    const controller = new AbortController();
    abortRef.current = controller;
    const { signal } = controller;

    setError(null);
    review.reset();
    setGenerating(format);
    setStep('texto');

    if (window.matchMedia('(max-width: 1179px)').matches) {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      stageRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }

    try {
      const { data, blob } = await requestPost(
        { topic, objetivo, entry, provider: activeProvider, format, artMode, brand },
        signal,
        (text) => {
          setStep('arte');
          // O texto chegou: o Revisor confere já, uma vez por post, enquanto a arte termina (não trava nada)
          review.run(buildReviewPost({ titulo: String(text.titulo ?? ''), legenda: String(text.legenda ?? ''), formatId: format.id, extra: reviewExtraOf(text) }));
        }
      );
      const imageUrl = URL.createObjectURL(blob);
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = imageUrl;

      setResult(toGeneratedPost(data, format, imageUrl, timestamp()));
      setFailedText(null);
      reviewExtra.current = reviewExtraOf(data);
      setCaption(data.legenda);
      setCopyState('idle');
      if (entry) {
        void savePost(toSavePayload(data, format, entry, blob)).then((failure) => {
          if (failure) setError(`A arte foi gerada, mas não foi salva no banco: ${failure}`);
        });
      }
      if (entry?.status === 'pendente') setEntryStatus(entry, 'gerado');
    } catch (err) {
      if (signal.aborted) return;
      review.reset();
      // Sem imagem não há arte: o texto fica na tela e nada é salvo
      setFailedText(err instanceof ImageFailedError ? err.texto : null);
      setError(
        err instanceof TypeError
          ? 'Não foi possível falar com o servidor. Verifique a conexão e tente de novo.'
          : err instanceof Error
            ? err.message
            : 'Erro desconhecido.'
      );
    } finally {
      if (abortRef.current === controller) {
        setStep('idle');
        setGenerating(null);
      }
    }
  }

  // Vindo do calendário com ?auto=1, a geração começa sozinha com o que está escrito no dia
  const autoParam = useQueryParam('auto');
  const autoStarted = useRef(false);
  useEffect(() => {
    if (autoParam !== '1' || !entry || autoStarted.current) return;
    autoStarted.current = true;
    // Tira o auto da URL para que recarregar a página não gere de novo
    window.history.replaceState(null, '', `/?data=${entry.date}&pos=${entry.slot}`);
    void generate();
    // generate é recriada a cada renderização; aqui só importa o momento em que o dia carrega
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoParam, entry]);

  async function copyCaption() {
    if (!caption) return;
    if (copyTimer.current) clearTimeout(copyTimer.current);
    try {
      await navigator.clipboard.writeText(caption);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
    copyTimer.current = setTimeout(() => setCopyState('idle'), 2500);
  }


  function runReview() {
    if (!current) return;
    review.run(buildReviewPost({ titulo: current.titulo, legenda: caption, formatId: current.format.id, extra: result ? reviewExtra.current : null }));
  }

  /** Troca o trecho na legenda da tela. Não salva: a legenda é salva quando o dono a edita ou publica. */
  function applyReviewSuggestion(point: ReviewPoint) {
    const { text, applied } = applySuggestion(caption, point);
    if (applied) {
      setCaption(text);
      setCopyState('idle');
    }
  }

  // Sem um dia do calendário o post não é salvo, então não há o que publicar daqui
  const canPublish = Boolean(entry && savedForDay);

  return (
    <main className="flex flex-col gap-5 w-full max-w-[1360px] mx-auto pt-3 pb-6 px-[clamp(16px,3vw,32px)]">
      {brandStatus === 'ready' && !brandConfigured && (
        <p className={CP_NOTE}>
          <strong>A IA ainda não conhece a sua marca.</strong> Envie alguns posts que a empresa já publicou para ela
          aprender o padrão. <Link href="/marca">Configurar identidade visual</Link>
        </p>
      )}

      {!dataParam && pending.length > 0 && <PendingStrip pending={pending} today={today} />}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 items-start min-[1180px]:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] min-[1180px]:gap-6">
        <form className={cn(CP_CARD, 'flex flex-col gap-6')} onSubmit={handleSubmit} noValidate>
          <header>
            <p className={cn(CP_MONO_LABEL, 'text-accent-text')}>Estúdio com IA</p>
            <h1 className="mt-1 text-[1.75rem] font-semibold tracking-[-0.02em] leading-[1.2]">Criar novo post</h1>
          </header>

          {entry && <DayCard entry={entry} otherEntry={otherEntry} topic={topic} onTopic={setTopic} />}

          <TopicBlock
            topic={topic}
            fromCalendar={entry !== undefined}
            hasError={Boolean(error)}
            onTopic={setTopic}
            onSubmit={() => void generate()}
          />

          <FormatPicker
            network={network}
            selected={selected}
            brand={brand}
            brandStatus={brandStatus}
            brandConfigured={brandConfigured}
            onFormat={setFormatId}
          />

          <ProviderPicker activeProvider={activeProvider} available={available} onProvider={setProvider} />

          <MoreOptions
            objetivo={objetivo}
            networkId={networkId}
            artMode={artMode}
            hasSamples={hasSamples}
            onObjetivo={setObjetivo}
            onNetwork={chooseNetwork}
            onArtMode={setArtModeChoice}
          />

          {error && (
            <p id="form-error" role="alert" className={CP_ERROR}>
              {error}
            </p>
          )}

          <div className="flex flex-col gap-2">
            <button type="submit" className={CP_BTN_GENERATE} aria-disabled={loading}>
              {loading ? <span className={SPINNER} aria-hidden="true" /> : <span aria-hidden="true">{ICON_SPARKLE}</span>}
              {loading ? 'Gerando…' : current ? 'Gerar de novo' : 'Gerar post'}
            </button>
            <p className={CP_GENERATE_NOTE}>
              {NETWORK_LABELS[selected.network]} · {selected.label} · {selected.width} × {selected.height}
            </p>
          </div>
        </form>

        <div className="flex flex-col gap-5 min-w-0" ref={stageRef}>
          <section
            className={cn(CP_CARD, CP_PREVIEW)}
            aria-label="Prévia do post"
            style={
              {
                '--w': shown.width,
                '--h': shown.height,
                '--safe-top': shown.safeTop,
                '--safe-bottom': shown.safeBottom
              } as React.CSSProperties
            }
          >
            <Stage
              shown={shown}
              selected={selected}
              current={current}
              loading={loading}
              step={step}
              stepMessage={stepMessage}
              hasSafeArea={hasSafeArea}
              showEmpty={showEmpty}
              outdated={outdated}
            />
            <CaptionPane
              current={current}
              loading={loading}
              generatedNow={result !== null}
              tone={brandConfigured ? brand.tomDeVoz : null}
              caption={caption}
              copyState={copyState}
              onCaptionChange={setCaption}
              onCaptionBlur={() => {
                if (entry) updatePostCaption(entry.date, entry.slot, caption).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Não foi possível salvar a legenda.'));
              }}
              onCopy={copyCaption}
            />
            {current && !loading && current.modoAviso && (
              <p role="alert" className={cn(CP_NOTE, 'col-span-full')}>
                <strong>{current.modo === 'template' ? 'A arte saiu pelo template.' : 'Confira a arte.'}</strong> {current.modoAviso}
              </p>
            )}
            {current && !loading && current.imageWarning && (
              <p role="alert" className={cn(CP_NOTE, 'col-span-full')}>
                <strong>A foto de fundo é um placeholder.</strong> {current.imageWarning} O prompt e o JSON abaixo continuam valendo
                para gerar a foto em outra IA.
              </p>
            )}
          </section>

          {current && !loading && (
            <BrandReview state={review.state} caption={caption} onRun={runReview} onApply={applyReviewSuggestion} />
          )}

          {failedText && !loading && <ImageFailureBlock texto={failedText} onRetry={() => void generate()} />}

          {current && !loading && entry && savedForDay && (
            <PublishBlock key={entryKey(entry.date, entry.slot)} date={entry.date} slot={entry.slot} formatId={savedForDay.formatId} caption={caption} />
          )}

          {current && !loading && !canPublish && (
            <section className={cn(CP_CARD, CP_PUBLISH)} aria-labelledby="publicar-titulo">
              <h2 id="publicar-titulo" className={CP_TITLE}>
                Publicar no Instagram
              </h2>
              <p className={CP_HINT}>
                Este post não está ligado a um dia do calendário, por isso não fica salvo e não dá para publicar ou agendar daqui. Baixe a
                arte e copie a legenda, ou comece por um dia do <Link href="/calendario">Calendário</Link>.
              </p>
            </section>
          )}

          {current && !loading && <ReusePanel current={current} brand={brand} />}
        </div>
      </div>
    </main>
  );
}
