'use client';

import { BTN_QUIET } from '@/styles/painel';
import PageHeader from '@/components/ui/PageHeader';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BTN_PRIMARY,
  ERROR_BOX,
  NOTICE_OK,
  PN_GRID,
  PN_KPI,
  PN_NOTE,
  PN_NUM_MD,
  PN_PAGE,
  PN_SECTION_H2,
  PN_SECTION_HEAD,
  PN_STORY_GRID,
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
import { describeStoriesRefresh, summarizeStories, type StoriesRefreshSummary, type StoryView } from '@/lib/publishing/stories-view';
import { when } from '../../format';
import StoryCard from '../StoryCard';

/** Cabeçalho da tela: a frase ocupa o que sobra e o botão fica ao lado (embaixo no celular). */
const HEAD = 'flex items-start justify-between gap-4 max-[720px]:flex-col [&>h1]:flex-1';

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
