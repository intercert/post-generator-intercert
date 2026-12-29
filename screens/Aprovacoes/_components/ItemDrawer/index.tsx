'use client';

import { usePrepareApproved } from '@/hooks/use-prepare';
import { useSavedPosts } from '@/lib/post-store';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { SUGGESTION_FORMATS, SUGGESTION_FORMAT_LABELS } from '@/lib/agents/suggestion-format';
import type { DecisionResult } from '@/lib/agents/decide';
import { whenLabel } from '@/lib/agents/inbox-view';
import Slides from '@/components/ui/Slides';
import ArtThumb from '../ArtThumb';
import ClientLink from '../ClientLink';
import NextStepBlock from '@/components/ui/NextStepBlock';
import { stepOfResult } from '@/lib/agents/next-step';
import { decideItem, type DecisionBody } from '@/lib/agents/inbox-client';
import { quandoFromLocalInput } from '@/lib/agents/publication-plan';
import { isStoryFormat } from '@/lib/publishing/constants';
import PublicationPlan, { editedQuando } from '../PublicationPlan';
import { FORM_INPUT, FORM_LABEL, btn } from '@/styles/agencia';
import { ACTIONS, BLOCK, BLOCK_SOFT, BLOCK_TEXT, BLOCK_TITLE, ERROR, FIELD, KICKER, SOFT } from '@/styles/aprovacoes';
import type { Mode, ItemDrawerProps } from './types';

/** Formulário de edição ou de recusa na gaveta. */
const FORM = 'flex flex-col gap-3 pt-4 border-t border-dashed border-line-strong';
const FORM_TITLE = 'text-[0.9375rem] font-[650]';
/** Texto longo de um campo: o `textarea` do painel tem no mínimo 9rem de altura. */
const TEXTAREA = `${FORM_INPUT} min-h-36 resize-y leading-[1.5]`;

/** Gaveta com o conteúdo completo de um item e os botões de decisão. Aprovar nunca publica por conta própria (AD-8); só o plano de publicação, aprovado por você, agenda. */
/** A legenda do post que o plano vai agendar, e o caminho para mudar antes de aprovar. */
function PlanCaption({ src }: { src: string }) {
  const [, date, slot] = /posts\/([\d-]+)\/image\?slot=(\d+)/.exec(src) ?? [];
  const post = useSavedPosts()[`${date}:${slot}`];
  if (!post) return null;
  if (isStoryFormat(post.formatId)) {
    return (
      <section className={BLOCK} aria-label="Formato">
        <h3 className={BLOCK_TITLE}>Story</h3>
        <p className={BLOCK_TEXT}>Vai aos stories, sem legenda, e fica 24 horas no ar.</p>
        <Link className="text-[0.875rem] font-semibold text-accent-text" href={`/?data=${date}&pos=${slot}`}>
          Gerar de novo
        </Link>
      </section>
    );
  }
  return (
    <section className={BLOCK} aria-label="Legenda">
      <h3 className={BLOCK_TITLE}>Legenda</h3>
      <p className={`${BLOCK_TEXT} whitespace-pre-wrap`}>{post.legenda}</p>
      <Link className="text-[0.875rem] font-semibold text-accent-text" href={`/?data=${date}&pos=${slot}`}>
        Mudar a legenda ou gerar de novo
      </Link>
    </section>
  );
}

export default function ItemDrawer({ item, onDecided, onClientLinkChanged, onClose }: ItemDrawerProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<Mode>('ver');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<DecisionResult | null>(null);
  const [motivo, setMotivo] = useState('');
  const [values, setValues] = useState<Record<string, string>>(item.editavel ? { ...item.editavel.valores } : {});

  const prepareApproved = usePrepareApproved();

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  async function decide(body: DecisionBody) {
    setBusy(true);
    setError(null);
    try {
      const result = await decideItem(item.id, body);
      setOutcome(result);
      void prepareApproved([result]);
      onDecided();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível salvar a decisão.');
      // Um 409 quer dizer que a caixa mudou (já decidido, dia cheio): recarrega para refletir
      onDecided();
    } finally {
      setBusy(false);
    }
  }

  const set = (key: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setValues((v) => ({ ...v, [key]: e.target.value }));
  const { conteudo } = item;
  // A sugestão aprovada já vai para a fila, então não oferece "gerar" de novo
  const next = outcome?.estado === 'aprovada' && item.origem !== 'sugestao' ? stepOfResult(outcome) : null;
  // Plano de publicação: o horário do campo, quando o dono o mudou (e é válido)
  const planOriginal = item.editavel?.tipo === 'publicacao' ? item.editavel.valores.quando : '';
  const planEdit = item.editavel?.tipo === 'publicacao' ? editedQuando(planOriginal, values.quando ?? '') : null;
  const quandoInvalid = item.editavel?.tipo === 'publicacao' && quandoFromLocalInput(values.quando ?? '') === null;

  return (
    <dialog ref={ref} className="ml-auto w-[min(560px,100vw)] h-dvh max-h-dvh p-0 border-l border-line bg-surface text-ink shadow-[-24px_0_60px_rgba(11,19,43,0.3)] open:flex open:flex-col backdrop:bg-[rgba(11,19,43,0.5)]" aria-labelledby="ap-drawer-title" onClose={onClose} onMouseDown={(e) => e.target === ref.current && ref.current?.close()}>
      <header className="flex items-start justify-between gap-3 pt-5 px-6 pb-3.5 border-b border-line">
        <div>
          <p className={KICKER}>
            {item.agenteNome} · {item.tipoRotulo} · {whenLabel(item.criadoEm)}
          </p>
          <h2 id="ap-drawer-title" className="mt-1 font-display text-[1.375rem] font-semibold [overflow-wrap:anywhere]">{item.titulo}</h2>
        </div>
        <button type="button" className="flex-none size-9 rounded-full bg-transparent text-muted text-[1.5rem] leading-none cursor-pointer hover:bg-surface-high hover:text-ink" onClick={() => ref.current?.close()} aria-label="Fechar">
          ×
        </button>
      </header>

      <div className="flex flex-1 flex-col gap-5 px-6 py-5 overflow-y-auto">
        {outcome ? (
          <div
            className="flex flex-col items-start gap-3 p-4 border border-[color-mix(in_srgb,var(--ok)_45%,var(--line))] rounded-(--radius-control) bg-ok-wash data-[estado=recusada]:border-line data-[estado=recusada]:bg-surface-high"
            role="status"
            data-estado={outcome.estado}
          >
            <p>
              <strong>{outcome.estado === 'aprovada' ? 'Aprovado.' : 'Recusado.'}</strong>{' '}
              {outcome.estado === 'aprovada'
                ? item.tipo === 'publicacao'
                  ? 'A publicação ficou agendada. O painel publica na hora marcada, e você acompanha no Calendário.'
                  : item.origem === 'sugestao'
                    ? 'Estou preparando a arte e a legenda; o sino avisa quando ficar pronto. Mantenha o sistema aberto.'
                    : 'Nada foi publicado nem agendado.'
                : 'O agente não vai usar este item.'}
            </p>
            {next?.tipo === 'link' && item.tipo !== 'publicacao' && conteudo.carrossel && <Slides carrossel={conteudo.carrossel} />}
            {next && <NextStepBlock step={next} onArtDone={onDecided} />}
          </div>
        ) : (
          <>
            {conteudo.carrossel ? <Slides carrossel={conteudo.carrossel} /> : conteudo.imagem && <ArtThumb imagem={conteudo.imagem} large />}
            {item.tipo === 'publicacao' && conteudo.imagem && <PlanCaption src={conteudo.imagem.src} />}
            {conteudo.campos.length > 0 && (
              <dl className="flex flex-col gap-3.5">
                {conteudo.campos.map((f) => (
                  <div key={f.rotulo}>
                    <dt className="text-muted font-mono text-[0.6875rem] tracking-[0.06em] uppercase">{f.rotulo}</dt>
                    <dd className="mt-1 text-[0.9375rem] [overflow-wrap:anywhere] whitespace-pre-wrap">{f.valor}</dd>
                  </div>
                ))}
              </dl>
            )}
            {conteudo.justificativa && (
              <section className={BLOCK} aria-label="Justificativa do agente">
                <h3 className={BLOCK_TITLE}>Por que o {item.agenteNome} propôs isto</h3>
                <p className={BLOCK_TEXT}>{conteudo.justificativa}</p>
              </section>
            )}
            {conteudo.revisao && (
              <section className={`${BLOCK} group`} aria-label="Parecer do Revisor" data-verdict={conteudo.revisao.veredito}>
                <h3 className={BLOCK_TITLE}>
                  Parecer do Revisor:{' '}
                  <span className="px-2.5 py-0.5 rounded-full bg-surface-variant group-data-[verdict=ajustar]:bg-warn-wash group-data-[verdict=ajustar]:text-warn-text group-data-[verdict=revisar]:bg-danger-wash group-data-[verdict=revisar]:text-danger group-data-[verdict=ok]:bg-ok-wash">{conteudo.revisao.vereditoRotulo}</span>
                </h3>
                <p className={BLOCK_TEXT}>{conteudo.revisao.manchete}</p>
                {conteudo.revisao.parecer && <p className={BLOCK_SOFT}>{conteudo.revisao.parecer}</p>}
                {conteudo.revisao.contagem && <p className={BLOCK_SOFT}>{conteudo.revisao.contagem}</p>}
                {conteudo.revisao.pontos.length > 0 && (
                  <ol className="flex flex-col gap-3 mt-1 p-0 list-none">
                    {conteudo.revisao.pontos.map((p, i) => (
                      <li
                        key={`${i}-${p.motivo}`}
                        className="flex flex-col gap-1 pl-3 border-l-[3px] border-l-line-strong data-[severity=grave]:border-l-danger data-[severity=atencao]:border-l-warn"
                        data-severity={p.gravidade}
                      >
                        <p className="text-muted font-mono text-[0.9375rem]">
                          {p.gravidadeRotulo} · {p.tipoRotulo}
                        </p>
                        {p.trecho && <q>{p.trecho}</q>}
                        <p className={BLOCK_TEXT}>{p.motivo}</p>
                        {p.sugestao !== null && (
                          <p className={BLOCK_SOFT}>
                            Sugestão: <em>{p.sugestao}</em>
                          </p>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            )}
            {conteudo.campos.length === 0 && !conteudo.justificativa && !conteudo.revisao && <p className={SOFT}>O agente não deixou o conteúdo em um formato que a tela saiba mostrar.</p>}

            {(item.tipo === 'arte' || item.tipo === 'post') && item.origem === 'tarefa' && <ClientLink item={item} onChanged={onClientLinkChanged ?? (() => {})} />}

            {item.editavel?.tipo === 'publicacao' && !outcome && <PublicationPlan original={item.editavel.valores.quando} value={values.quando ?? ''} onChange={(v) => setValues((cur) => ({ ...cur, quando: v }))} disabled={busy} />}

            {mode === 'editar' && item.editavel && item.editavel.tipo !== 'publicacao' && (
              <form
                className={FORM}
                onSubmit={(e) => {
                  e.preventDefault();
                  void decide({ acao: 'aprovar', edicao: values });
                }}
              >
                <h3 className={FORM_TITLE}>Editar e aprovar</h3>
                {item.editavel.tipo === 'sugestao' ? (
                  <>
                    <label className={FIELD}>
                      <span className={FORM_LABEL}>Tema</span>
                      <input className={FORM_INPUT} value={values.tema ?? ''} onChange={set('tema')} maxLength={120} required />
                    </label>
                    <label className={FIELD}>
                      <span className={FORM_LABEL}>Formato</span>
                      <select className={FORM_INPUT} value={values.formato ?? 'feed'} onChange={set('formato')}>
                        {SUGGESTION_FORMATS.map((f) => (
                          <option key={f} value={f}>
                            {SUGGESTION_FORMAT_LABELS[f]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className={FIELD}>
                      <span className={FORM_LABEL}>Objetivo</span>
                      <input className={FORM_INPUT} value={values.objetivo ?? ''} onChange={set('objetivo')} maxLength={200} required />
                    </label>
                    <label className={FIELD}>
                      <span className={FORM_LABEL}>Dia no calendário</span>
                      <input className={FORM_INPUT} type="date" value={values.date ?? ''} onChange={set('date')} required />
                    </label>
                  </>
                ) : (
                  <>
                    <label className={FIELD}>
                      <span className={FORM_LABEL}>Título</span>
                      <input className={FORM_INPUT} value={values.titulo ?? ''} onChange={set('titulo')} maxLength={200} />
                    </label>
                    <label className={FIELD}>
                      <span className={FORM_LABEL}>Legenda</span>
                      <textarea className={TEXTAREA} rows={8} value={values.legenda ?? ''} onChange={set('legenda')} maxLength={2200} />
                    </label>
                  </>
                )}
                <div className={ACTIONS}>
                  <button type="submit" className={btn('primary', 'sm')} disabled={busy}>
                    {busy ? 'Aprovando…' : 'Aprovar com as edições'}
                  </button>
                  <button type="button" className={btn('quiet', 'sm')} disabled={busy} onClick={() => setMode('ver')}>
                    Voltar
                  </button>
                </div>
              </form>
            )}

            {mode === 'recusar' && (
              <form
                className={FORM}
                onSubmit={(e) => {
                  e.preventDefault();
                  void decide({ acao: 'recusar', ...(motivo.trim() ? { motivo: motivo.trim() } : {}) });
                }}
              >
                <h3 className={FORM_TITLE}>Recusar</h3>
                <label className={FIELD}>
                  <span className={FORM_LABEL}>Motivo (opcional)</span>
                  <textarea className={TEXTAREA} rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={500} placeholder="O que não serviu? Ajuda o agente a acertar na próxima." />
                </label>
                {item.origem === 'sugestao' && <p className={SOFT}>Sugestões do Estrategista não guardam o motivo; a recusa vale mesmo assim.</p>}
                <div className={ACTIONS}>
                  <button type="submit" className={btn('primary', 'sm')} disabled={busy}>
                    {busy ? 'Recusando…' : 'Confirmar recusa'}
                  </button>
                  <button type="button" className={btn('quiet', 'sm')} disabled={busy} onClick={() => setMode('ver')}>
                    Voltar
                  </button>
                </div>
              </form>
            )}

            {error && (
              <p role="alert" className={ERROR}>
                {error}
              </p>
            )}
          </>
        )}
      </div>

      <footer className="flex flex-wrap items-center gap-2 px-6 py-3.5 border-t border-line">
        {outcome ? (
          <button type="button" className={btn('quiet', 'sm')} onClick={() => ref.current?.close()}>
            Fechar
          </button>
        ) : mode === 'ver' ? (
          <>
            <button
              type="button"
              className={btn('primary', 'sm')}
              disabled={busy || (item.editavel?.tipo === 'publicacao' && quandoInvalid)}
              onClick={() => void decide({ acao: 'aprovar', ...(planEdit ? { edicao: { quando: planEdit } } : {}) })}
            >
              {busy ? 'Salvando…' : item.tipo === 'publicacao' ? 'Aprovar e agendar' : item.origem === 'sugestao' ? 'Gerar imagem' : 'Aprovar'}
            </button>
            {item.editavel && item.editavel.tipo !== 'publicacao' && (
              <button type="button" className={btn('quiet', 'sm')} disabled={busy} onClick={() => setMode('editar')}>
                {item.origem === 'sugestao' ? 'Editar e gerar' : 'Editar e aprovar'}
              </button>
            )}
            <button type="button" className={btn('quiet', 'sm')} disabled={busy} onClick={() => setMode('recusar')}>
              Recusar
            </button>
            <p className={`${SOFT} basis-full`}>{item.tipo === 'publicacao' ? 'Aprovar agenda a publicação no horário acima; o painel publica na hora marcada.' : item.origem === 'sugestao' ? 'Aprovar gera a arte e a legenda (usa a IA). Nada é publicado nem agendado sem você.' : 'Aprovar não publica nem agenda nada.'}</p>
          </>
        ) : null}
      </footer>
    </dialog>
  );
}
