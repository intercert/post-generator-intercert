'use client';

import { useLayoutEffect, useRef } from 'react';
import { PIECE_KIND_LABEL, type FunnelPieceView, type FunnelStage, type FunnelView } from '@/lib/agents/funnel-types';
import { pieceSituation, situationLabel, stageDetail, type CalendarDay, type CalendarWeek } from '@/lib/agents/funnel-detail';
import { NO_DATA, plural, textOrNoData } from '@/lib/agents/funnel-view';
import { EYEBROW, btn } from '@/app/_agencia/ui';
import { PIECE_ICONS } from './icons';
import { CHIP, CHIP_TONE, DD, DT, HINT } from './ui';

const H3 = 'text-[1rem] font-semibold';

/** Posição do dia dentro da semana (coluna 1 a 7). Escritas por inteiro para o Tailwind achá-las. */
const COLUMN = ['col-start-1', 'col-start-2', 'col-start-3', 'col-start-4', 'col-start-5', 'col-start-6', 'col-start-7'];

function DayCell({ day }: { day: CalendarDay }) {
  const titles = day.pecas.map((p) => `${PIECE_KIND_LABEL[p.tipo]}: ${p.titulo}`).join('\n');
  return (
    <div
      className={`${COLUMN[(day.dia - 1) % 7]} flex flex-col items-center gap-1 min-w-0 min-h-14 py-1.5 border rounded-lg ${day.pecas.length > 0 ? 'border-accent bg-accent-wash text-accent-text' : 'border-line bg-surface-high text-muted'} ${day.naEtapa ? '' : 'border-dashed border-warn'}`}
      title={titles || undefined}
    >
      <span className="font-mono text-[0.6875rem]">{day.dia}</span>
      {day.pecas.slice(0, 2).map((p) => (
        <span key={p.id}>{PIECE_ICONS[p.tipo]}</span>
      ))}
      {day.pecas.length > 2 && <span className="font-mono text-[0.6875rem]">+{day.pecas.length - 2}</span>}
    </div>
  );
}

function PieceRow({ piece }: { piece: FunnelPieceView }) {
  return (
    <li className="flex flex-col gap-1 min-w-0 p-3 border border-line rounded-(--radius-control) bg-surface-high">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-muted text-[0.75rem] font-semibold">
          {PIECE_ICONS[piece.tipo]}
          {PIECE_KIND_LABEL[piece.tipo] ?? NO_DATA}
        </span>
        <span className={`${CHIP} ${CHIP_TONE[pieceSituation(piece) === 'pendente' ? 'neutro' : 'ok']}`}>{situationLabel(piece)}</span>
      </div>
      <p className="text-[0.875rem] font-semibold [overflow-wrap:anywhere]">{textOrNoData(piece.titulo)}</p>
      <p className="text-[0.8125rem] [overflow-wrap:anywhere]">{textOrNoData(piece.tema)}</p>
      <p className={`${HINT} [overflow-wrap:anywhere]`}>Chamada: {textOrNoData(piece.cta)}</p>
    </li>
  );
}

/** Uma semana: a fita com os sete dias e, na linha do tempo abaixo, as peças dia a dia. */
function Week({ week }: { week: CalendarWeek }) {
  const comPecas = week.dias.filter((d) => d.pecas.length > 0);
  return (
    <section className="flex flex-col gap-2.5" aria-label={`Semana ${week.numero}`}>
      <h4 className={EYEBROW}>
        Semana {week.numero} · {plural(week.totalPecas, 'peça', 'peças')}
      </h4>
      <div className="grid grid-cols-7 gap-1" aria-hidden="true">
        {week.dias.map((day) => (
          <DayCell key={day.dia} day={day} />
        ))}
      </div>
      {comPecas.length === 0 ? (
        <p className={HINT}>Nenhuma peça nesta semana.</p>
      ) : (
        <ol className="flex flex-col gap-3 m-0 ml-1.5 pl-4 border-l-2 border-line-strong list-none">
          {comPecas.map((day) => (
            <li key={day.dia} className="relative flex flex-col gap-2 before:content-[''] before:absolute before:top-1 before:-left-[22px] before:size-2.5 before:rounded-full before:bg-accent">
              <span className="font-mono text-[0.75rem] font-medium">
                Dia {day.dia}
                {!day.naEtapa && <span className="text-warn-text"> · fora da faixa da etapa</span>}
              </span>
              <ul className="flex flex-col gap-2 m-0 p-0 list-none">
                {day.pecas.map((piece) => (
                  <PieceRow key={piece.id} piece={piece} />
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** O painel lateral com o detalhamento de uma etapa do funil. */
export default function StageDetail({ funil, etapa, onClose }: { funil: FunnelView; etapa: FunnelStage; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const d = stageDetail(funil, etapa);

  // Modal nativo: prende o foco, fecha no Esc e devolve o foco a quem abriu
  useLayoutEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
    return () => el?.close();
  }, []);

  const facts: [string, string][] = [
    ['Objetivo', d.objetivo],
    ['Público', d.publico],
    ['Mensagem', d.mensagem],
    ['Métrica', d.metrica],
    ['Como medir', d.comoMedir],
    ['Dias', d.duracao === null ? d.faixa : `${d.faixa} (${plural(d.duracao, 'dia', 'dias')})`]
  ];

  const situacao: [string, number][] = [
    ['Enviadas', d.situacao.enviadas],
    ['Com texto', d.situacao.comTexto],
    ['Pendentes', d.situacao.pendentes]
  ];

  return (
    <dialog
      ref={dialog}
      className="fixed inset-y-0 right-0 left-auto m-0 ml-auto w-[min(640px,100vw)] max-w-full h-dvh max-h-dvh p-0 border-0 border-l border-line bg-surface text-ink shadow-(--shadow-float) animate-[pn-drawer-in_260ms_cubic-bezier(0.16,1,0.3,1)] motion-reduce:animate-none backdrop:bg-black/60"
      aria-labelledby="fn-detalhe-titulo"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // O navegador pode fechar sozinho (Esc repetido); o evento atrasado de uma remontagem é ignorado
      onClose={() => {
        if (!dialog.current?.open) onClose();
      }}
      // Clique no fundo escurecido (o conteúdo cobre todo o painel)
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex flex-col gap-6 min-h-full h-full p-6 overflow-y-auto max-[561px]:p-4">
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className={EYEBROW}>
              Etapa {d.posicao} de 4 · {d.faixa}
            </span>
            <h2 id="fn-detalhe-titulo" className="mt-1 font-display text-[1.5rem] font-semibold leading-[1.2]">
              {d.label}
            </h2>
            <p className={HINT}>{d.hint}</p>
          </div>
          <button type="button" className={btn('quiet', 'sm')} onClick={onClose}>
            Fechar
          </button>
        </header>

        <dl className="flex flex-col gap-3 text-[0.875rem]">
          {facts.map(([term, value]) => (
            <div key={term}>
              <dt className={DT}>{term}</dt>
              <dd className={DD}>{value}</dd>
            </div>
          ))}
        </dl>

        <section className="flex flex-col gap-2" aria-label="Situação das peças">
          <h3 className={H3}>Situação</h3>
          <dl className="grid grid-cols-3 gap-2">
            {situacao.map(([term, value]) => (
              <div key={term} className="p-3 border border-line rounded-(--radius-control) bg-surface-high">
                <dt className={DT}>{term}</dt>
                <dd className="font-mono text-[1.375rem] font-medium">{value}</dd>
              </div>
            ))}
          </dl>
          <p className={HINT}>Enviadas contam as peças do Instagram; com texto, as peças de apoio.</p>
        </section>

        <section className="flex flex-col gap-2" aria-label="Peças por tipo">
          <h3 className={H3}>Peças por tipo</h3>
          {d.tipos.length === 0 ? (
            <p className={HINT}>{NO_DATA}</p>
          ) : (
            <ul className="flex flex-wrap gap-2 m-0 p-0 list-none">
              {d.tipos.map((k) => (
                <li key={k.tipo} className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-line rounded-full text-[0.8125rem]">
                  {PIECE_ICONS[k.tipo]}
                  {k.label}
                  <strong className="font-mono">{k.total}</strong>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="flex flex-col gap-2" aria-label="Chamadas para ação">
          <h3 className={H3}>Chamadas para ação</h3>
          {d.ctas.length === 0 ? (
            <p className={HINT}>{NO_DATA}</p>
          ) : (
            <ul className="flex flex-col gap-1.5 m-0 p-0 list-none text-[0.875rem]">
              {d.ctas.map((cta) => (
                <li key={cta.texto} className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 [overflow-wrap:anywhere]">{cta.texto}</span>
                  <span className={`${HINT} flex-none`}>{plural(cta.pecas, 'peça', 'peças')}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="flex flex-col gap-4" aria-label="Calendário das peças">
          <h3 className={H3}>Linha do tempo</h3>
          {d.semanas.length === 0 && d.semDia.length === 0 && <p className={HINT}>{NO_DATA}</p>}
          {d.semanas.map((week) => (
            <Week key={week.numero} week={week} />
          ))}
          {d.semDia.length > 0 && (
            <div className="flex flex-col gap-2">
              <h4 className={EYEBROW}>Sem dia definido</h4>
              <ul className="flex flex-col gap-2 m-0 p-0 list-none">
                {d.semDia.map((piece) => (
                  <PieceRow key={piece.id} piece={piece} />
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </dialog>
  );
}
