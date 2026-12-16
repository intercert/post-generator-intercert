'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Card, Eyebrow, Hot, NoDataState, Sentence, SkeletonCard, Underline } from '@/components/painel/ui';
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
import './stories.css';

const when = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const dayOf = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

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
    <button type="button" className="btn btn-primary" onClick={refresh} disabled={busy || (stories === null && !loadError)}>
      {busy ? 'Coletando… pode levar alguns instantes' : 'Atualizar agora'}
    </button>
  );

  const messages = (
    <div className="st-messages">
      {notice && (
        <p className="notice-ok" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {loadError && (
        <p role="alert" className="error">
          {loadError}
        </p>
      )}
    </div>
  );

  if (stories === null) {
    return (
      <main className="pn-page">
        <div className="st-head">
          <Sentence>Seus stories</Sentence>
          {button}
        </div>
        {messages}
        {!loadError && (
          <section className="pn-grid" aria-label="Carregando os stories" aria-busy="true">
            {[0, 1, 2, 3].map((i) => (
              <SkeletonCard key={i} className="pn-span-3" />
            ))}
          </section>
        )}
      </main>
    );
  }

  if (stories.length === 0) {
    return (
      <main className="pn-page">
        <div className="st-head">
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
    <main className="pn-page">
      <div className="st-head">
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

      <section className="pn-grid" aria-label="Resumo dos stories">
        <Card className="pn-span-3 pn-kpi">
          <Eyebrow>Stories em 30 dias</Eyebrow>
          <p className="pn-num pn-num-md">{summary.count}</p>
        </Card>
        <Card className="pn-span-3 pn-kpi">
          <Eyebrow>Alcance médio</Eyebrow>
          <p className="pn-num pn-num-md">{summary.reachAverage === null ? 'sem dado' : formatInt(summary.reachAverage)}</p>
        </Card>
        <Card className="pn-span-3 pn-kpi">
          <Eyebrow>Taxa de saída</Eyebrow>
          <p className="pn-num pn-num-md">{summary.exitRate === null ? 'sem dado' : formatPercent(summary.exitRate)}</p>
        </Card>
        <Card className="pn-span-3 pn-kpi">
          <Eyebrow>Respostas</Eyebrow>
          <p className="pn-num pn-num-md">{summary.replies === null ? 'sem dado' : formatInt(summary.replies)}</p>
        </Card>
      </section>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }} aria-label="Cada story">
        <div className="pn-section-head">
          <h2>Cada story</h2>
          <span className="pn-note">
            {lastCollected ? `Última coleta: ${when(lastCollected)}. ` : ''}
            {summary.poucosEspectadores > 0 ? `${summary.poucosEspectadores} com poucos espectadores. ` : ''}
            {summary.semNumeros > 0 ? `${summary.semNumeros} sem números.` : ''}
          </span>
        </div>
        <div className="pn-story-grid">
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
    <Card className="pn-story">
      <div className="st-thumb" data-tone="1">
        {story.miniatura && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={story.miniatura} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
        )}
        <div className="pn-art-row">
          <span className="pn-chip" data-kind="tipo">
            {story.tipo === 'video' ? 'Story em vídeo' : 'Story'}
          </span>
          <span className="pn-chip" data-kind="origem">
            {dayOf(story.publicadoEm)}
          </span>
        </div>
        <div className="pn-art-row st-thumb-foot">
          <span className="pn-chip" data-kind={story.expirado ? 'origem' : 'publicado'}>
            {story.expirado ? 'Expirado' : `Ativo até ${when(story.expiraEm)}`}
          </span>
          {best && (
            <span className="pn-chip" data-kind="best">
              Mais respostas
            </span>
          )}
        </div>
      </div>

      {story.legenda && <p className="st-warn">{story.legenda}</p>}

      <dl className="pn-story-stats">
        <div>
          <dt>Alcance</dt>
          <dd>{countOrNoData(v?.reach)}</dd>
        </div>
        <div>
          <dt>Saídas</dt>
          <dd>{countOrNoData(v?.exits)}</dd>
        </div>
        <div>
          <dt>Respostas</dt>
          <dd>{countOrNoData(v?.replies)}</dd>
        </div>
      </dl>

      {status === 'poucos-espectadores' && (
        <p className="st-status" role="note">
          Poucos espectadores: a Meta só mostra os números de um story com 5 espectadores ou mais.
        </p>
      )}
      {status === 'sem-numeros' && (
        <p className="st-status" role="note">
          Sem números. {story.tentativa?.motivo ?? 'A Meta não devolveu os números deste story.'}
        </p>
      )}
      {status === 'aguardando' && (
        <p className="st-status" data-kind="espera" role="note">
          Aguardando a primeira coleta (de 3 em 3 horas).
        </p>
      )}

      {v && hasNavigation(v) && (
        <div>
          <Eyebrow>Navegação</Eyebrow>
          <dl className="st-nav">
            <div>
              <dt>Avançar</dt>
              <dd>{countOrNoData(v.tapsForward)}</dd>
            </div>
            <div>
              <dt>Voltar</dt>
              <dd>{countOrNoData(v.tapsBack)}</dd>
            </div>
            <div>
              <dt>Sair</dt>
              <dd>{countOrNoData(v.exits)}</dd>
            </div>
            <div>
              <dt>Próximo story</dt>
              <dd>{countOrNoData(v.nextStory)}</dd>
            </div>
          </dl>
        </div>
      )}

      {story.ultima?.aviso && <p className="st-warn">{story.ultima.aviso}</p>}

      {story.serie.length > 0 && (
        <details className="st-series">
          <summary>
            {story.serie.length} {story.serie.length === 1 ? 'coleta' : 'coletas'}
            {story.ultima ? `, a última com números em ${when(story.ultima.collectedAt)}` : ''}
          </summary>
          <ul>
            {[...story.serie].reverse().map((c) => (
              <li key={c.collectedAt}>
                <span>{when(c.collectedAt)}</span>
                <strong>{collectionLabel(c)}</strong>
              </li>
            ))}
          </ul>
        </details>
      )}

      {showLink && (
        <a className="pn-link" href={story.permalink ?? undefined} target="_blank" rel="noopener noreferrer">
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
