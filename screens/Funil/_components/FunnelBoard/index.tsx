'use client';

import Link from 'next/link';
import { useState } from 'react';
import { FUNNEL_GOAL_LABEL, FUNNEL_PACE_LABEL, MAX_SEND_PIECES, type FunnelStage } from '@/lib/agents/funnel-types';
import { NO_DATA, countPieces, countsLine, formatCreated, funnelActions, funnelStatus, groupByStage, leftoverNote, nextStep, plural, sendBatch, textOrNoData } from '@/lib/agents/funnel-view';
import { EYEBROW, btn } from '@/styles/agencia';
import FunnelGraphic from '@/screens/Funil/_components/FunnelGraphic';
import StageBand from '@/screens/Funil/_components/StageBand';
import StageDetail from '@/screens/Funil/_components/StageDetail';
import AdPlan from '@/components/ui/AdPlan';
import { briefOfFunnel } from '@/lib/ad-plan/brief';
import { FunnelMeasureProvider } from '@/screens/Funil/_components/FunnelMeasure';
import ResultsPanel from '@/screens/Funil/_components/ResultsPanel';
import { BANNER_TEXT, BANNER_TONE, CARD, CHIP, CHIP_TONE, DD, DT, HINT } from '@/screens/Funil/ui';
import type { FunnelBoardProps } from './types';

/** O funil aberto: resumo, o que falta fazer, as ações do dono e as quatro faixas que afunilam. */
export default function FunnelBoard({
  funil,
  sending,
  writing,
  archiving,
  notice,
  onDismissNotice,
  onSend,
  onWrite,
  onSave,
  onPieceChange,
  onArchive
}: FunnelBoardProps) {
  const [confirming, setConfirming] = useState(false);
  // Guarda de qual funil é a etapa aberta: ao trocar de funil, o detalhe não vai junto.
  const [detail, setDetail] = useState<{ funnelId: string; etapa: FunnelStage } | null>(null);
  const etapaAberta = detail?.funnelId === funil.id ? detail.etapa : null;
  const status = funnelStatus(funil.estado);
  const actions = funnelActions(funil.estado);
  const step = nextStep(funil);
  const groups = groupByStage(funil);
  const all = sendBatch(funil);
  const counts = countPieces(funil.pecas);
  const brief = funil.briefing;
  const duracao = typeof brief?.duracaoDias === 'number' ? brief.duracaoDias : null;
  const busy = sending !== null;

  return (
    <article className="flex flex-col gap-4 min-w-0" aria-label={`Funil: ${textOrNoData(funil.titulo)}`} data-estado={funil.estado}>
      <header className={`${CARD} gap-2.5`}>
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div>
            <span className={EYEBROW}>Criado em {formatCreated(funil.createdAt)}</span>
            <h2 className="mt-1 font-display text-[1.5rem] font-semibold leading-[1.2] [overflow-wrap:anywhere]">{textOrNoData(funil.titulo)}</h2>
          </div>
          <span className={`${CHIP} ${CHIP_TONE[status.tone]}`}>
            {status.label}
          </span>
        </div>
        <p className="max-w-[52rem] text-[0.9375rem]">{textOrNoData(funil.resumo)}</p>
        <p className="text-muted font-mono text-[0.75rem] tracking-[0.04em]">{countsLine(counts)}</p>

        <details>
          <summary className="w-fit text-accent-text text-[0.8125rem] font-semibold cursor-pointer focus-visible:outline-2! focus-visible:outline-accent!">Ver o pedido que gerou este funil</summary>
          <dl className="grid grid-cols-[repeat(auto-fit,minmax(210px,1fr))] gap-x-5 gap-y-2.5 mt-3 p-3 border border-dashed border-line-strong rounded-(--radius-control) text-[0.8125rem]">
            <div>
              <dt className={DT}>Objetivo</dt>
              <dd className={DD}>{textOrNoData(brief?.objetivo)}</dd>
            </div>
            <div>
              <dt className={DT}>Tipo</dt>
              <dd className={DD}>{(brief && FUNNEL_GOAL_LABEL[brief.tipo]) ?? NO_DATA}</dd>
            </div>
            <div>
              <dt className={DT}>Oferta</dt>
              <dd className={DD}>{textOrNoData(brief?.oferta)}</dd>
            </div>
            <div>
              <dt className={DT}>Público</dt>
              <dd className={DD}>{brief?.publico ? brief.publico : 'Não informado'}</dd>
            </div>
            <div>
              <dt className={DT}>Duração</dt>
              <dd className={DD}>{duracao === null ? NO_DATA : plural(duracao, 'dia', 'dias')}</dd>
            </div>
            <div>
              <dt className={DT}>Ritmo</dt>
              <dd className={DD}>{(brief && FUNNEL_PACE_LABEL[brief.ritmo]) ?? NO_DATA}</dd>
            </div>
            <div>
              <dt className={DT}>Observações</dt>
              <dd className={DD}>{brief?.observacoes ? brief.observacoes : 'Nenhuma'}</dd>
            </div>
          </dl>
        </details>
      </header>

      {notice && (
        <div className={BANNER_TONE[notice.tone === 'ok' ? 'ok' : 'erro']} role={notice.tone === 'ok' ? 'status' : 'alert'}>
          <p className={BANNER_TEXT}>{notice.text}</p>
          <span className="inline-flex flex-wrap gap-2">
            {notice.href && (
              <Link className={btn('quiet', 'sm')} href={notice.href}>
                {notice.linkLabel ?? 'Abrir'}
              </Link>
            )}
            <button type="button" className={btn('quiet', 'sm')} onClick={onDismissNotice}>
              Dispensar
            </button>
          </span>
        </div>
      )}

      <div className={BANNER_TONE[step.kind === 'aprovar' ? 'espera' : step.kind === 'arquivado' ? 'neutro' : 'info']} role="status">
        <p className={BANNER_TEXT}>
          <strong>O que falta: </strong>
          {step.message}
        </p>
        {step.href && (
          <Link className={btn('quiet', 'sm')} href={step.href}>
            {step.linkLabel ?? 'Abrir'}
          </Link>
        )}
      </div>

      {!actions.somenteLeitura && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2" role="group" aria-label="Ações do funil">
          {funil.estado === 'aprovado' && all.podeEnviar && (
            <button type="button" className={btn('primary')} disabled={busy} onClick={() => onSend()}>
              {sending === 'todas' ? 'Enviando à agência…' : all.rotulo}
            </button>
          )}
          {funil.estado === 'aprovado' && all.motivo && <span className={HINT}>{all.motivo}</span>}
          {funil.estado === 'aprovado' && all.limitado && <span className={HINT}>Cada envio leva até {MAX_SEND_PIECES} peças; {leftoverNote(all.total - all.ids.length)}.</span>}
          <a className={btn('quiet')} href="#plano-de-anuncios">
            Plano de anúncios
          </a>
          {actions.arquivar && !confirming && (
            <button type="button" className={`${btn('quiet')} ml-auto`} disabled={busy || archiving} onClick={() => setConfirming(true)}>
              Arquivar
            </button>
          )}
          {confirming && (
            <span className="inline-flex flex-wrap items-center gap-2 ml-auto px-3 py-2 border border-warn rounded-(--radius-control) bg-warn-wash text-[0.8125rem]" role="group" aria-label="Confirmar o arquivamento">
              <span>Arquivar este funil? Ele fica só para consulta. Pedidos já enviados continuam em “Pedir à equipe”, no Criar post.</span>
              <button
                type="button"
                className={btn('primary', 'sm')}
                disabled={archiving}
                onClick={() => {
                  onArchive();
                  setConfirming(false);
                }}
              >
                {archiving ? 'Arquivando…' : 'Sim, arquivar'}
              </button>
              <button type="button" className={btn('quiet', 'sm')} onClick={() => setConfirming(false)}>
                Cancelar
              </button>
            </span>
          )}
        </div>
      )}

      <FunnelGraphic funil={funil} selected={etapaAberta} onSelect={(etapa) => setDetail({ funnelId: funil.id, etapa })} />
      {etapaAberta && <StageDetail funil={funil} etapa={etapaAberta} onClose={() => setDetail(null)} />}

      <FunnelMeasureProvider funil={funil} onPieceChange={onPieceChange}>
        <ResultsPanel />
        <div className="flex flex-col gap-1.5 [--fn-d:28px] max-[901px]:[--fn-d:10px] max-[561px]:[--fn-d:4px]">
          {groups.map((group, i) => (
            <StageBand
              key={group.etapa}
              group={group}
              index={i}
              estado={funil.estado}
              duracaoDias={duracao}
              pecasPorEnviar={sendBatch(funil, group.etapa)}
              sending={sending === group.etapa}
              busy={busy}
              writing={writing}
              onSend={() => onSend(group.etapa)}
              onWrite={onWrite}
              onSave={onSave}
            />
          ))}
        </div>
      </FunnelMeasureProvider>

      <span id="plano-de-anuncios" className="-mb-4 scroll-mt-4" />
      <AdPlan key={funil.id} origem="funil" origemId={funil.id} brief={briefOfFunnel(funil)} />
    </article>
  );
}
