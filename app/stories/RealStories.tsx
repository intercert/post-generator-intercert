'use client';

import { BTN_QUIET } from '@/styles/painel';
import PageHeader from '@/components/ui/PageHeader';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BTN_PRIMARY,
  ERROR_BOX,
  NOTICE_OK,
  PN_ART_ROW,
  PN_CHIP,
  PN_GRID,
  PN_KPI,
  PN_LINK,
  PN_NOTE,
  PN_NUM_MD,
  PN_PAGE,
  PN_SECTION_H2,
  PN_SECTION_HEAD,
  PN_STORY,
  PN_STORY_DD,
  PN_STORY_DT,
  PN_STORY_GRID,
  PN_STORY_STAT,
  PN_STORY_STATS,
  SPAN_3
} from '@/styles/painel';
import Card from '@/components/ui/Card';
import Eyebrow from '@/components/ui/Eyebrow';
import Hot from '@/components/ui/Hot';
import NoDataState from '@/components/ui/NoDataState';
import Sentence from '@/components/ui/Sentence';
import SkeletonCard from '@/components/ui/SkeletonCard';
import Underline from '@/components/ui/Underline';
import { apiJson, errorFrom, readKeepAliveJson } from '@/lib/api-client';
import { formatInt, formatPercent } from '@/lib/format-number';
import { countOrNoData } from '@/lib/publishing/insights-view';
import {
  describeStoriesRefresh,
  hasNavigation,
  storyStatus,
  summarizeStories,
  type StoriesRefreshSummary,
  type StoryCollectionView,
  type StoryView
} from '@/lib/publishing/stories-view';

const when = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const dayOf = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

/** Cabeçalho da tela: a frase ocupa o que sobra e o botão fica ao lado (embaixo no celular). */
const HEAD = 'flex items-start justify-between gap-4 max-[720px]:flex-col [&>h1]:flex-1';
/** Miniatura do story: a imagem cobre tudo e as faixas de chips ficam por cima dela. */
const THUMB = 'relative flex aspect-[9/13] flex-col justify-between overflow-hidden rounded-2xl bg-(image:--art-1) p-3';
const THUMB_IMG = 'absolute inset-0 h-full w-full object-cover';
const STATUS = 'rounded-xl bg-danger-wash px-3 py-2.5 text-[0.8125rem] leading-[1.4] text-ink data-[kind=espera]:bg-[rgba(0,0,0,0.04)] data-[kind=espera]:text-muted';
const NAV_DT = 'font-mono text-[0.625rem] tracking-[0.06em] text-muted uppercase';
const NAV_DD = 'font-mono text-[0.875rem] font-medium';
const WARN = 'text-[0.75rem] leading-[1.4] text-muted';

/** Stories reais da conta: lidos de /api/stories (só da empresa atual, sem token), coletados pelo job de 3 em 3 horas. */
export default function RealStories() {
  const [stories, setStories] = useState<StoryView[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const fetchStories = useCallback(() => apiJson<{ stories: StoryView[] }>('/api/stories', { cache: 'no-store' }), []);

  useEffect(() => {
    let alive = true;
    fetchStories()
      .then((data) => {
        if (!alive) return;
        setStories(data.stories);
        // O Next guarda a tela ao sair dela; ao voltar, uma falha antiga não pode ficar sobre os dados novos.
        setLoadError('');
      })
      .catch((err: unknown) => alive && setLoadError(err instanceof Error ? err.message : 'Não foi possível ler os stories.'));
    return () => {
      alive = false;
    };
  }, [fetchStories]);

  async function refresh() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/stories/atualizar', { method: 'POST' });
      if (!res.ok) throw new Error(await errorFrom(res, 'Não foi possível atualizar os stories.'));
      const summary = await readKeepAliveJson<StoriesRefreshSummary>(res, 'Não foi possível atualizar os stories.');
      setNotice(describeStoriesRefresh(summary));
      setStories((await fetchStories()).stories);
      setLoadError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível atualizar os stories.');
    } finally {
      setBusy(false);
    }
  }

  const summary = useMemo(() => summarizeStories(stories ?? []), [stories]);
  const lastCollected = useMemo(() => {
    const times = (stories ?? []).flatMap((s) => (s.tentativa ? [s.tentativa.collectedAt] : []));
    return times.length ? times.reduce((a, b) => (a > b ? a : b)) : null;
  }, [stories]);

  const button = (
    <button type="button" className={BTN_PRIMARY} onClick={refresh} disabled={busy || (stories === null && !loadError)}>
      {busy ? 'Coletando… pode levar alguns instantes' : 'Atualizar agora'}
    </button>
  );

  const messages = (
    <div className="flex flex-col gap-2">
      {notice && (
        <p className={NOTICE_OK} role="status">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className={ERROR_BOX}>
          {error}
        </p>
      )}
      {loadError && (
        <div role="alert" className={ERROR_BOX}>
          <p>{loadError}</p>
          <button type="button" className={BTN_QUIET} onClick={() => window.location.reload()}>
            Tentar de novo
          </button>
        </div>
      )}
    </div>
  );

  if (stories === null) {
    return (
      <main className={PN_PAGE}>
        <PageHeader href="/stories" />
        <div className={HEAD}>
          <Sentence>Seus stories</Sentence>
          {button}
        </div>
        {messages}
        {!loadError && (
          <section className={PN_GRID} aria-label="Carregando os stories" aria-busy="true">
            {[0, 1, 2, 3].map((i) => (
              <SkeletonCard key={i} className={SPAN_3} />
            ))}
          </section>
        )}
      </main>
    );
  }

  if (stories.length === 0) {
    return (
      <main className={PN_PAGE}>
        <PageHeader href="/stories" />
        <div className={HEAD}>
          <Sentence>Nenhum story coletado ainda.</Sentence>
          {button}
        </div>
        {messages}
        <NoDataState title="Ainda não temos os números dos seus stories">
          O Instagram só guarda os números de um story por 24 horas. A coleta do painel roda de 3 em 3 horas e os grava para você acompanhar depois. Publique um story e,
          com a conta conectada, ele aparece aqui.
        </NoDataState>
      </main>
    );
  }

  return (
    <main className={PN_PAGE}>
      <PageHeader href="/stories" />
      <div className={HEAD}>
        <Sentence>
          {summary.reachAverage === null ? (
            <>
              <Hot>
                {summary.count} {summary.count === 1 ? 'story' : 'stories'}
              </Hot>{' '}
              nos últimos 30 dias, e a Meta ainda não deu os números deles.
            </>
          ) : (
            <>
              Seus{' '}
              <Hot>
                {summary.count} {summary.count === 1 ? 'story' : 'stories'}
              </Hot>{' '}
              alcançaram em média <Underline>{formatInt(summary.reachAverage)} pessoas</Underline>
              {summary.exitRate !== null && <>, e {formatPercent(summary.exitRate)} saíram antes do fim</>}.
            </>
          )}
        </Sentence>
        {button}
      </div>
      {messages}

      <section className={PN_GRID} aria-label="Resumo dos stories">
        <Card className={`${SPAN_3} ${PN_KPI}`}>
          <Eyebrow>Stories em 30 dias</Eyebrow>
          <p className={PN_NUM_MD}>{summary.count}</p>
        </Card>
        <Card className={`${SPAN_3} ${PN_KPI}`}>
          <Eyebrow>Alcance médio</Eyebrow>
          <p className={PN_NUM_MD}>{summary.reachAverage === null ? 'sem dado' : formatInt(summary.reachAverage)}</p>
        </Card>
        <Card className={`${SPAN_3} ${PN_KPI}`}>
          <Eyebrow>Taxa de saída</Eyebrow>
          <p className={PN_NUM_MD}>{summary.exitRate === null ? 'sem dado' : formatPercent(summary.exitRate)}</p>
        </Card>
        <Card className={`${SPAN_3} ${PN_KPI}`}>
          <Eyebrow>Respostas</Eyebrow>
          <p className={PN_NUM_MD}>{summary.replies === null ? 'sem dado' : formatInt(summary.replies)}</p>
        </Card>
      </section>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }} aria-label="Cada story">
        <div className={PN_SECTION_HEAD}>
          <h2 className={PN_SECTION_H2}>Cada story</h2>
          <span className={PN_NOTE}>
            {lastCollected ? `Última coleta: ${when(lastCollected)}. ` : ''}
            {summary.poucosEspectadores > 0 ? `${summary.poucosEspectadores} com poucos espectadores. ` : ''}
            {summary.semNumeros > 0 ? `${summary.semNumeros} sem números.` : ''}
          </span>
        </div>
        <div className={PN_STORY_GRID}>
          {stories.map((story) => (
            <StoryCard key={story.id} story={story} best={story.id === summary.bestId} />
          ))}
        </div>
      </section>
    </main>
  );
}

function StoryCard({ story, best }: { story: StoryView; best: boolean }) {
  const status = storyStatus(story);
  const v = story.ultima?.valores ?? null;
  const showLink = !story.expirado && story.permalink?.startsWith('https://');

  return (
    <Card className={PN_STORY}>
      <div className={THUMB} data-tone="1">
        {story.miniatura && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className={THUMB_IMG} src={story.miniatura} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
        )}
        <div className={`${PN_ART_ROW} relative`}>
          <span className={PN_CHIP} data-kind="tipo">
            {story.tipo === 'video' ? 'Story em vídeo' : 'Story'}
          </span>
          <span className={PN_CHIP} data-kind="origem">
            {dayOf(story.publicadoEm)}
          </span>
        </div>
        <div className={`${PN_ART_ROW} relative mt-auto`}>
          <span className={PN_CHIP} data-kind={story.expirado ? 'origem' : 'publicado'}>
            {story.expirado ? 'Expirado' : `Ativo até ${when(story.expiraEm)}`}
          </span>
          {best && (
            <span className={PN_CHIP} data-kind="best">
              Mais respostas
            </span>
          )}
        </div>
      </div>

      {story.legenda && <p className={WARN}>{story.legenda}</p>}

      <dl className={PN_STORY_STATS}>
        <div className={PN_STORY_STAT}>
          <dt className={PN_STORY_DT}>Alcance</dt>
          <dd className={PN_STORY_DD}>{countOrNoData(v?.reach)}</dd>
        </div>
        <div className={PN_STORY_STAT}>
          <dt className={PN_STORY_DT}>Saídas</dt>
          <dd className={PN_STORY_DD}>{countOrNoData(v?.exits)}</dd>
        </div>
        <div className={PN_STORY_STAT}>
          <dt className={PN_STORY_DT}>Respostas</dt>
          <dd className={PN_STORY_DD}>{countOrNoData(v?.replies)}</dd>
        </div>
      </dl>

      {status === 'poucos-espectadores' && (
        <p className={STATUS} role="note">
          Poucos espectadores: a Meta só mostra os números de um story com 5 espectadores ou mais.
        </p>
      )}
      {status === 'sem-numeros' && (
        <p className={STATUS} role="note">
          Sem números. {story.tentativa?.motivo ?? 'A Meta não devolveu os números deste story.'}
        </p>
      )}
      {status === 'aguardando' && (
        <p className={STATUS} data-kind="espera" role="note">
          Aguardando a primeira coleta (de 3 em 3 horas).
        </p>
      )}

      {v && hasNavigation(v) && (
        <div>
          <Eyebrow>Navegação</Eyebrow>
          <dl className="grid grid-cols-4 gap-2">
            <div className={PN_STORY_STAT}>
              <dt className={NAV_DT}>Avançar</dt>
              <dd className={NAV_DD}>{countOrNoData(v.tapsForward)}</dd>
            </div>
            <div className={PN_STORY_STAT}>
              <dt className={NAV_DT}>Voltar</dt>
              <dd className={NAV_DD}>{countOrNoData(v.tapsBack)}</dd>
            </div>
            <div className={PN_STORY_STAT}>
              <dt className={NAV_DT}>Sair</dt>
              <dd className={NAV_DD}>{countOrNoData(v.exits)}</dd>
            </div>
            <div className={PN_STORY_STAT}>
              <dt className={NAV_DT}>Próximo story</dt>
              <dd className={NAV_DD}>{countOrNoData(v.nextStory)}</dd>
            </div>
          </dl>
        </div>
      )}

      {story.ultima?.aviso && <p className={WARN}>{story.ultima.aviso}</p>}

      {story.serie.length > 0 && (
        <details>
          <summary className="cursor-pointer text-[0.8125rem] font-medium text-accent-text">
            {story.serie.length} {story.serie.length === 1 ? 'coleta' : 'coletas'}
            {story.ultima ? `, a última com números em ${when(story.ultima.collectedAt)}` : ''}
          </summary>
          <ul className="mt-2.5 flex flex-col gap-1.5 text-[0.8125rem]">
            {[...story.serie].reverse().map((c) => (
              <li key={c.collectedAt} className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-muted">
                <span>{when(c.collectedAt)}</span>
                <strong className="font-medium text-ink">{collectionLabel(c)}</strong>
              </li>
            ))}
          </ul>
        </details>
      )}

      {showLink && (
        <a className={PN_LINK} href={story.permalink ?? undefined} target="_blank" rel="noopener noreferrer">
          Abrir no Instagram
        </a>
      )}
    </Card>
  );
}

/** Uma linha da série: alcance e saídas, ou o que aconteceu (sem inventar zero). */
function collectionLabel(c: StoryCollectionView): string {
  if (!c.ok || !c.valores) return c.motivo?.startsWith('Poucos espectadores') ? 'poucos espectadores' : 'sem números';
  return `alcance ${countOrNoData(c.valores.reach)} · saídas ${countOrNoData(c.valores.exits)} · respostas ${countOrNoData(c.valores.replies)}`;
}
