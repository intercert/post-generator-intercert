'use client';

import { PN_ART_ROW, PN_CHIP, PN_LINK, PN_STORY, PN_STORY_DD, PN_STORY_DT, PN_STORY_STAT, PN_STORY_STATS } from '@/styles/painel';
import Card from '@/components/ui/Card';
import Eyebrow from '@/components/ui/Eyebrow';
import { countOrNoData } from '@/lib/publishing/insights-view';
import { hasNavigation, storyStatus, type StoryCollectionView } from '@/lib/publishing/stories-view';
import { when } from '../../format';
import type { StoryCardProps } from './types';

const dayOf = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

/** Miniatura do story: a imagem cobre tudo e as faixas de chips ficam por cima dela. */
const THUMB = 'relative flex aspect-[9/13] flex-col justify-between overflow-hidden rounded-2xl bg-(image:--art-1) p-3';
const THUMB_IMG = 'absolute inset-0 h-full w-full object-cover';
const STATUS = 'rounded-xl bg-danger-wash px-3 py-2.5 text-[0.8125rem] leading-[1.4] text-ink data-[kind=espera]:bg-[rgba(0,0,0,0.04)] data-[kind=espera]:text-muted';
const NAV_DT = 'font-mono text-[0.625rem] tracking-[0.06em] text-muted uppercase';
const NAV_DD = 'font-mono text-[0.875rem] font-medium';
const WARN = 'text-[0.75rem] leading-[1.4] text-muted';

export default function StoryCard({ story, best }: StoryCardProps) {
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
