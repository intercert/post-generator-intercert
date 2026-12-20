'use client';

import { confirmDialog } from '@/components/ui/ConfirmDialog';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { DEFAULT_FORMAT_ID, DEFAULT_NETWORK, NETWORK_LABELS, getFormat, getNetwork, type NetworkId, type PostFormat } from '@/lib/formats';
import { ICON_SPARKLE } from '@/components/ui/NavIcons';
import { useBrand, useBrandConfigured, useBrandStatus } from '@/hooks/use-brand';
import { useProviders } from '@/hooks/use-providers';
import { useSampleCounts } from '@/hooks/use-samples';
import type { ArtMode } from '@/lib/samples';
import { entryKey, entryTopic, formatDay, isValidDate, needsWork, parseISO, parseSlot, toISO } from '@/lib/calendar';
import { pendingSchedule, regenerateWarning } from '@/lib/calendar-warnings';
import { apiJson } from '@/lib/api-client';
import { entryForPost, isOccupied, nextFreeDay, relocate, replaceWarning, scheduleBlockMessage, type DayTarget, type Occupancy } from '@/lib/post-day';
import type { PublicationView } from '@/lib/publishing/types';
import { calendarStore, saveEntry, setEntryStatus, useCalendar, useCalendarStatus } from '@/hooks/use-calendar';
import { postsStore, savePost, updatePostCaption, usePostDetail, usePostsStatus, useSavedPosts } from '@/lib/post-store';
import { useQueryParam } from '@/hooks/use-query-param';
import { useToday } from '@/hooks/use-today';
import './criar-post.css';
import { cn } from '@/lib/utils';
import { PROVIDERS, STEP_MESSAGES } from '@/lib/generate/screen-constants';
import DayCard from './_home/DayCard';
import { ImageFailedError, requestPost, toGeneratedPost, toSavePayload, type PostResponse } from '@/lib/generate/screen-request';
import ImageFailureBlock from './_home/ImageFailureBlock';
import BrandReview from './_home/BrandReview';
import CaptionPane from './_home/CaptionPane';
import FormatPicker from './_home/FormatPicker';
import MoreOptions from './_home/MoreOptions';
import ComeceAqui from '@/components/ui/ComeceAqui';
import PendingStrip from './_home/PendingStrip';
import ProviderPicker from './_home/ProviderPicker';
import PublishBlock from '@/components/ui/PublishBlock';
import ReusePanel from './_home/ReusePanel';
import TargetPicker from './_home/TargetPicker';
import { applySuggestion, buildReviewPost, reviewExtraOf, type ReviewExtra } from '@/lib/review-view';
import Stage from './_home/Stage';
import TopicBlock from './_home/TopicBlock';
import { useBrandReview } from './_home/use-brand-review';
import type { ReviewPoint } from '@/lib/agents/brand-review-types';
import type { CopyState, FailedPostText, GeneratedPost, Provider, Step } from '@/lib/generate/screen-types';
import {
  CP_BTN_GENERATE,
  CP_BTN_PRIMARY_FULL,
  CP_CARD,
  CP_ERROR,
  CP_GENERATE_NOTE,
  CP_HINT,
  CP_MONO_LABEL,
  CP_NOTE,
  CP_PREVIEW,
  CP_PUBLISH,
  CP_TITLE
} from '@/styles/criar-post';

/** Indicador de espera do botão de gerar (gira só para quem não pediu menos movimento). */
const SPINNER =
  'size-[1em] border-2 border-current border-r-transparent rounded-full text-accent-text motion-safe:animate-[spin_0.8s_linear_infinite]';


/** O que falta gravar de um post gerado: no banco, no dia e na posição escolhidos. */
interface SaveJob {
  data: PostResponse;
  format: PostFormat;
  blob: Blob;
  target: DayTarget;
  /** A posição estava livre quando a geração começou: se alguém a ocupou depois, o post vai para outro lugar. */
  wasFree: boolean;
  /** O item do calendário (se já existe) continua como está; senão ele recebe o tema deste post. */
  keepEntry: boolean;
  topic: string;
  objetivo: string;
}

/** O que o banco tem agora (já carregado nos armazenamentos). */
function currentOccupancy(): Occupancy {
  return { entries: calendarStore.getSnapshot().data, postKeys: Object.keys(postsStore.getSnapshot().data) };
}

/** Busca calendário e posts de novo; false se algum dos dois não respondeu. */
async function refreshDays(): Promise<boolean> {
  await Promise.all([calendarStore.refresh(), postsStore.refresh()]);
  return calendarStore.getSnapshot().status === 'ready' && postsStore.getSnapshot().status === 'ready';
}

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
  const slotParam = parseSlot(useQueryParam('pos')) ?? 1;
  const urlTarget: DayTarget | null = isValidDate(dataParam) ? { date: dataParam, slot: slotParam } : null;
  // Vindo de um pedido à agência (/pedidos), o texto que o Redator escreveu preenche o tema e o direcionamento
  const temaParam = useQueryParam('tema');
  const objetivoParam = useQueryParam('objetivo');
  const calendar = useCalendar();
  const savedPosts = useSavedPosts();
  const calendarStatus = useCalendarStatus().status;
  const postsStatus = usePostsStatus().status;
  const daysStatus =
    calendarStatus === 'error' || postsStatus === 'error' ? 'error' : calendarStatus === 'ready' && postsStatus === 'ready' ? 'ready' : 'loading';
  const occupancy: Occupancy = { entries: calendar, postKeys: Object.keys(savedPosts) };
  const today = useToday();
  // Posts que ainda pedem ação: os dos últimos 7 dias que ficaram para trás e os próximos
  const pending = (() => {
    const t = parseISO(today);
    if (!t) return [];
    const weekAgo = new Date(t.year, t.month, t.day - 7);
    const since = toISO(weekAgo.getFullYear(), weekAgo.getMonth(), weekAgo.getDate());
    return calendar.filter((e) => needsWork(e.status) && e.date >= since).slice(0, 3);
  })();
  // Todo post tem um dia: o do link, o que o dono escolheu aqui ou o próximo livre
  const [picked, setPicked] = useState<DayTarget | null>(null);
  const [pickCount, setPickCount] = useState(0);
  const target = picked ?? urlTarget ?? (daysStatus === 'ready' ? nextFreeDay(occupancy, today) : null);
  const targetKey = target ? entryKey(target.date, target.slot) : '';
  const entry = target ? calendar.find((e) => e.date === target.date && e.slot === target.slot) : undefined;
  // Só o dia que veio no link manda no tema e traz o post salvo; o dia sugerido ou trocado não mexe no que está escrito
  const linkedEntry = picked === null && urlTarget ? entry : undefined;
  const otherEntry = entry ? calendar.find((e) => e.date === entry.date && e.slot !== entry.slot) : undefined;
  // A escolha do dia aparece quando o link não traz um dia que existe no calendário
  const choosing = linkedEntry === undefined && (urlTarget === null || picked !== null || daysStatus === 'ready');
  const [topicDraft, setTopic] = useState<string | null>(null);
  const [objetivoDraft, setObjetivo] = useState<string | null>(null);
  // Sem tema no link, um dia já planejado que o dono escolheu empresta o dele
  const topic =
    topicDraft ?? (linkedEntry ? entryTopic(linkedEntry) || linkedEntry.objetivo : temaParam.slice(0, 300) || (entry ? entryTopic(entry) : ''));
  const objetivo = objetivoDraft ?? linkedEntry?.objetivo ?? objetivoParam.slice(0, 300);

  // Post já gerado para o dia do link: reaparece ao voltar à tela
  const savedForDay = targetKey ? savedPosts[targetKey] : undefined;
  const savedDetail = usePostDetail(target?.date, target?.slot, savedForDay?.savedAt);
  const savedFormat = savedForDay ? getFormat(savedForDay.formatId) : undefined;
  const restored: GeneratedPost | null =
    picked === null && urlTarget && savedForDay && savedFormat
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

  // Gravação do post gerado: só depois dela dá para publicar ou agendar
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');
  const [savedKey, setSavedKey] = useState('');
  const [notice, setNotice] = useState('');
  const [checking, setChecking] = useState(false);
  const busyRef = useRef(false);
  const jobRef = useRef<SaveJob | null>(null);
  // Revisão de marca do post mostrado: o parecer é de um dia só; ao trocar de dia ele volta ao começo
  const review = useBrandReview(String(pickCount));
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
  // O post na tela é o que está salvo neste dia (se a gravação falhou, o salvo é outro e não se publica nem se edita)
  const persisted = Boolean(savedForDay) && (result ? saveState === 'saved' && savedKey === targetKey : restored !== null);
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

  function chooseTarget(next: DayTarget) {
    setPicked(next);
    setPickCount((n) => n + 1);
    setError(null);
    // O tema que está na tela continua ao trocar de dia
    if (topic) setTopic(topic);
    if (objetivo) setObjetivo(objetivo);
  }

  /**
   * Antes de gastar IA: confere no banco o dia escolhido, bloqueia o agendado e pede confirmação para substituir.
   * Devolve null se não é para gerar. `confirmed` é o "gerar" que o Calendário já confirmou (?auto=1).
   */
  async function prepare(confirmed: boolean): Promise<Pick<SaveJob, 'target' | 'wasFree' | 'keepEntry'> | null> {
    if (!(await refreshDays())) {
      setError('Não foi possível conferir o Calendário, e sem ele o post não seria salvo. Verifique a conexão e tente de novo.');
      return null;
    }
    const now = currentOccupancy();
    const chosen = picked ?? urlTarget ?? nextFreeDay(now, today);
    if (!chosen || !isValidDate(chosen.date)) {
      setError('Escolha o dia deste post.');
      return null;
    }
    const planned = now.entries.find((e) => e.date === chosen.date && e.slot === chosen.slot);
    const fromLink = picked === null && urlTarget !== null;
    const taken = isOccupied(now, chosen);

    if (taken) {
      const publication = await apiJson<{ publication: PublicationView | null }>(`/api/publications?date=${chosen.date}&slot=${chosen.slot}`, {
        cache: 'no-store'
      }).then(
        (data) => data.publication,
        () => undefined
      );
      const schedule = pendingSchedule(publication, planned?.status);
      if (schedule) {
        setError(scheduleBlockMessage(chosen, schedule));
        return null;
      }
      // No dia do link, preencher o item planejado é o esperado; só a arte já salva pede confirmação
      const saved = now.postKeys.includes(entryKey(chosen.date, chosen.slot));
      const question = fromLink ? (saved ? regenerateWarning(null) : null) : replaceWarning(now, chosen);
      if (question && !confirmed && !(await confirmDialog({ title: 'Substituir o post salvo?', text: question, confirmLabel: 'Gerar e substituir', danger: true }))) return null;
    }

    const sameTheme = planned !== undefined && topic.trim() === entryTopic(planned);
    return { target: chosen, wasFree: !taken, keepEntry: fromLink || sameTheme };
  }

  /** Grava a arte no dia escolhido e deixa o item no Calendário. Se falhar, `jobRef` guarda tudo para tentar de novo. */
  async function persist(job: SaveJob, legenda: string) {
    jobRef.current = job;
    setSaveState('saving');
    setNotice('');
    const fail = (message: string) => {
      setSaveState('failed');
      setError(`A arte foi gerada, mas ${message}`);
    };

    if (!(await refreshDays())) return fail('não foi possível falar com o Calendário para salvá-la.');
    const now = currentOccupancy();
    let place = job.target;
    if (job.wasFree && isOccupied(now, place)) {
      const free = relocate(now, place);
      if (!free) return fail('não há dia livre no calendário para salvá-la. Escolha um dia.');
      place = free;
      // A escolha na tela acompanha, para "Salvar de novo" não voltar à posição ocupada
      setPicked(free);
      setNotice(
        `O dia escolhido foi ocupado enquanto a arte era gerada. O post foi para o ${free.slot}º post de ${formatDay(free.date, true)}; nada foi substituído.`
      );
    }

    const planned = now.entries.find((e) => e.date === place.date && e.slot === place.slot);
    const keep = job.keepEntry && planned !== undefined;
    const item = keep ? planned : entryForPost(place, job.topic, job.objetivo);
    const failure = await savePost({ ...toSavePayload(job.data, job.format, item, job.blob), legenda });
    if (failure) return fail(`não foi salva no banco: ${failure}`);
    // A partir daqui a posição é deste post: tentar de novo não o muda de lugar
    jobRef.current = { ...job, target: place, wasFree: false };

    const entryFailure = keep ? (item.status === 'pendente' ? await setEntryStatus(item, 'gerado') : null) : await saveEntry(item);
    if (entryFailure) return fail(`o Calendário não foi atualizado: ${entryFailure}`);

    jobRef.current = null;
    setSaveState('saved');
    setSavedKey(entryKey(place.date, place.slot));
    // A tela passa a ser a deste dia (e recarregar volta nele), sem perder o que está escrito
    window.history.replaceState(null, '', `/?data=${place.date}&pos=${place.slot}`);
    setPicked(null);
  }

  /** "Salvar de novo": no dia que está na escolha agora, confirmando se ele tiver outra coisa. */
  async function retrySave() {
    let job = jobRef.current;
    if (!job) return;
    if (picked && isValidDate(picked.date) && entryKey(picked.date, picked.slot) !== entryKey(job.target.date, job.target.slot)) {
      const question = replaceWarning(occupancy, picked);
      if (question && !(await confirmDialog({ title: 'Substituir o que está neste dia?', text: question, confirmLabel: 'Substituir', danger: true }))) return;
      job = { ...job, target: picked, wasFree: question === null, keepEntry: false };
    }
    setError(null);
    void persist(job, caption);
  }

  async function generate(confirmed = false) {
    if (loading || busyRef.current || saveState === 'saving') return;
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
    busyRef.current = true;
    setChecking(true);
    const plan = await prepare(confirmed);
    busyRef.current = false;
    setChecking(false);
    if (!plan || signal.aborted) return;
    // O dia fica travado no que foi conferido, mesmo que a sugestão mude durante a geração
    setPicked(picked === null && urlTarget ? null : plan.target);
    setTopic(topic);
    setObjetivo(objetivo);
    const planned = currentOccupancy().entries.find((e) => e.date === plan.target.date && e.slot === plan.target.slot);

    setNotice('');
    review.reset();
    setGenerating(format);
    setStep('texto');

    if (window.matchMedia('(max-width: 1179px)').matches) {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      stageRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }

    try {
      const { data, blob } = await requestPost(
        {
          topic,
          objetivo,
          // Os detalhes do item só valem quando o post é daquele item
          entry: planned && plan.keepEntry ? planned : entryForPost(plan.target, '', objetivo),
          provider: activeProvider,
          format,
          artMode,
          brand
        },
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
      void persist({ data, format, blob, topic, objetivo, ...plan }, data.legenda);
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
    // O Calendário já confirmou antes de mandar para cá; o agendamento ainda é conferido
    void generate(true);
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

  return (
    <main className="flex flex-col gap-5 w-full max-w-[1360px] mx-auto pt-3 pb-6 px-[clamp(16px,3vw,32px)]">
      {brandStatus === 'ready' && !brandConfigured && (
        <p className={CP_NOTE}>
          <strong>A IA ainda não conhece a sua marca.</strong> Envie alguns posts que a empresa já publicou para ela
          aprender o padrão. <Link href="/marca">Configurar identidade visual</Link>
        </p>
      )}

      {!dataParam && <ComeceAqui ocultarQuandoCompleto />}
      {!dataParam && pending.length > 0 && <PendingStrip pending={pending} today={today} />}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 items-start min-[1180px]:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] min-[1180px]:gap-6">
        <form className={cn(CP_CARD, 'flex flex-col gap-6')} onSubmit={handleSubmit} noValidate>
          <header>
            <p className={cn(CP_MONO_LABEL, 'text-accent-text')}>Produzir</p>
            <h1 className="mt-1 text-[1.75rem] font-semibold tracking-[-0.02em] leading-[1.2]">Criar post</h1>
          </header>

          {linkedEntry && <DayCard entry={linkedEntry} otherEntry={otherEntry} topic={topic} onTopic={setTopic} />}
          {choosing && (
            <TargetPicker
              target={target}
              occupancy={occupancy}
              today={today}
              status={daysStatus}
              disabled={loading || checking || saveState === 'saving'}
              onChange={chooseTarget}
            />
          )}

          <TopicBlock
            topic={topic}
            fromCalendar={linkedEntry !== undefined}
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
            <button type="submit" className={CP_BTN_GENERATE} aria-disabled={loading || checking}>
              {loading ? <span className={SPINNER} aria-hidden="true" /> : <span aria-hidden="true">{ICON_SPARKLE}</span>}
              {loading ? 'Gerando…' : checking ? 'Conferindo o calendário…' : current ? 'Gerar de novo' : 'Gerar post'}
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
                if (persisted && target) updatePostCaption(target.date, target.slot, caption).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Não foi possível salvar a legenda.'));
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

          {notice && (
            <p role="status" className={CP_NOTE}>
              {notice}
            </p>
          )}

          {current && !loading && persisted && target && savedForDay && (
            <PublishBlock key={targetKey} date={target.date} slot={target.slot} formatId={savedForDay.formatId} caption={caption} />
          )}

          {current && !loading && !persisted && (saveState === 'saving' || saveState === 'failed') && (
            <section className={cn(CP_CARD, CP_PUBLISH)} aria-labelledby="publicar-titulo">
              <h2 id="publicar-titulo" className={CP_TITLE}>
                Publicar no Instagram
              </h2>
              {saveState === 'saving' ? (
                <p className={CP_HINT} role="status">
                  Salvando o post no Calendário…
                </p>
              ) : (
                <>
                  <p className={CP_HINT}>Este post ainda não está salvo, por isso não dá para publicar ou agendar. A arte continua na tela.</p>
                  <button type="button" className={cn(CP_BTN_PRIMARY_FULL, 'self-start')} onClick={retrySave}>
                    Salvar de novo
                  </button>
                </>
              )}
            </section>
          )}

          {current && !loading && <ReusePanel current={current} brand={brand} />}
        </div>
      </div>
    </main>
  );
}
