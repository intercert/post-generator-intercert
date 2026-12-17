'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { SUGGESTION_FORMATS, SUGGESTION_FORMAT_LABELS } from '@/lib/agents/suggestion-format';
import type { DecisionResult } from '@/lib/agents/decide';
import type { InboxItem } from '@/lib/agents/inbox';
import { whenLabel } from '@/lib/agents/inbox-view';
import ArtThumb from './ArtThumb';
import ClientLink from './ClientLink';
import { decideItem, type DecisionBody } from './inbox-client';
import { quandoFromLocalInput } from '@/lib/agents/publication-plan';
import PublicationPlan, { editedQuando } from './PublicationPlan';

type Mode = 'ver' | 'editar' | 'recusar';

interface Props {
  item: InboxItem;
  /** Chamado depois de uma decisão gravada, para a caixa recarregar. */
  onDecided: () => void;
  /** Chamado depois de criar ou cancelar o link do cliente (não decide nada), para o selo do cartão atualizar. */
  onClientLinkChanged?: () => void;
  onClose: () => void;
}

/** Gaveta com o conteúdo completo de um item e os botões de decisão. Aprovar nunca publica por conta própria (AD-8); só o plano de publicação, aprovado por você, agenda. */
export default function ItemDrawer({ item, onDecided, onClientLinkChanged, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<Mode>('ver');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<DecisionResult | null>(null);
  const [motivo, setMotivo] = useState('');
  const [values, setValues] = useState<Record<string, string>>(item.editavel ? { ...item.editavel.valores } : {});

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
  // Plano de publicação: o horário do campo, quando o dono o mudou (e é válido)
  const planOriginal = item.editavel?.tipo === 'publicacao' ? item.editavel.valores.quando : '';
  const planEdit = item.editavel?.tipo === 'publicacao' ? editedQuando(planOriginal, values.quando ?? '') : null;
  const quandoInvalid = item.editavel?.tipo === 'publicacao' && quandoFromLocalInput(values.quando ?? '') === null;

  return (
    <dialog ref={ref} className="ap-drawer" aria-labelledby="ap-drawer-title" onClose={onClose} onMouseDown={(e) => e.target === ref.current && ref.current?.close()}>
      <header className="ap-drawer-head">
        <div>
          <p className="ap-kicker">
            {item.agenteNome} · {item.tipoRotulo} · {whenLabel(item.criadoEm)}
          </p>
          <h2 id="ap-drawer-title">{item.titulo}</h2>
        </div>
        <button type="button" className="ap-close" onClick={() => ref.current?.close()} aria-label="Fechar">
          ×
        </button>
      </header>

      <div className="ap-drawer-body">
        {outcome ? (
          <div className="ap-outcome" role="status" data-estado={outcome.estado}>
            <p>
              <strong>{outcome.estado === 'aprovada' ? 'Aprovado.' : 'Recusado.'}</strong>{' '}
              {outcome.estado === 'aprovada'
                ? item.tipo === 'publicacao'
                  ? 'A publicação ficou agendada. O painel publica na hora marcada, e você acompanha no Calendário.'
                  : 'Nada foi publicado nem agendado: isso continua com você.'
                : 'O agente não vai usar este item.'}
            </p>
            {outcome.estado === 'aprovada' && item.origem === 'sugestao' && <p>O rascunho entrou no calendário.</p>}
            {outcome.estado === 'aprovada' && outcome.href && (
              <Link className="btn btn-primary btn-small" href={outcome.href}>
                Abrir no Criar post
              </Link>
            )}
          </div>
        ) : (
          <>
            {conteudo.imagem && <ArtThumb imagem={conteudo.imagem} large />}
            {conteudo.campos.length > 0 && (
              <dl className="ap-fields">
                {conteudo.campos.map((f) => (
                  <div key={f.rotulo}>
                    <dt>{f.rotulo}</dt>
                    <dd>{f.valor}</dd>
                  </div>
                ))}
              </dl>
            )}
            {conteudo.justificativa && (
              <section className="ap-block" aria-label="Justificativa do agente">
                <h3>Por que o {item.agenteNome} propôs isto</h3>
                <p>{conteudo.justificativa}</p>
              </section>
            )}
            {conteudo.revisao && (
              <section className="ap-block" aria-label="Parecer do Revisor" data-verdict={conteudo.revisao.veredito}>
                <h3>
                  Parecer do Revisor: <span className="ap-verdict">{conteudo.revisao.vereditoRotulo}</span>
                </h3>
                <p>{conteudo.revisao.manchete}</p>
                {conteudo.revisao.parecer && <p className="ap-soft">{conteudo.revisao.parecer}</p>}
                {conteudo.revisao.contagem && <p className="ap-soft">{conteudo.revisao.contagem}</p>}
                {conteudo.revisao.pontos.length > 0 && (
                  <ol className="ap-points">
                    {conteudo.revisao.pontos.map((p, i) => (
                      <li key={`${i}-${p.motivo}`} data-severity={p.gravidade}>
                        <p className="ap-point-meta">
                          {p.gravidadeRotulo} · {p.tipoRotulo}
                        </p>
                        {p.trecho && <q>{p.trecho}</q>}
                        <p>{p.motivo}</p>
                        {p.sugestao !== null && (
                          <p className="ap-soft">
                            Sugestão: <em>{p.sugestao}</em>
                          </p>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            )}
            {conteudo.campos.length === 0 && !conteudo.justificativa && !conteudo.revisao && <p className="ap-soft">O agente não deixou o conteúdo em um formato que a tela saiba mostrar.</p>}

            {(item.tipo === 'arte' || item.tipo === 'post') && item.origem === 'tarefa' && <ClientLink item={item} onChanged={onClientLinkChanged ?? (() => {})} />}

            {item.editavel?.tipo === 'publicacao' && !outcome && <PublicationPlan original={item.editavel.valores.quando} value={values.quando ?? ''} onChange={(v) => setValues((cur) => ({ ...cur, quando: v }))} disabled={busy} />}

            {mode === 'editar' && item.editavel && item.editavel.tipo !== 'publicacao' && (
              <form
                className="ap-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void decide({ acao: 'aprovar', edicao: values });
                }}
              >
                <h3>Editar e aprovar</h3>
                {item.editavel.tipo === 'sugestao' ? (
                  <>
                    <label className="ap-field">
                      <span className="label">Tema</span>
                      <input className="input" value={values.tema ?? ''} onChange={set('tema')} maxLength={120} required />
                    </label>
                    <label className="ap-field">
                      <span className="label">Formato</span>
                      <select className="input" value={values.formato ?? 'feed'} onChange={set('formato')}>
                        {SUGGESTION_FORMATS.map((f) => (
                          <option key={f} value={f}>
                            {SUGGESTION_FORMAT_LABELS[f]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="ap-field">
                      <span className="label">Objetivo</span>
                      <input className="input" value={values.objetivo ?? ''} onChange={set('objetivo')} maxLength={200} required />
                    </label>
                    <label className="ap-field">
                      <span className="label">Dia no calendário</span>
                      <input className="input" type="date" value={values.date ?? ''} onChange={set('date')} required />
                    </label>
                  </>
                ) : (
                  <>
                    <label className="ap-field">
                      <span className="label">Título</span>
                      <input className="input" value={values.titulo ?? ''} onChange={set('titulo')} maxLength={200} />
                    </label>
                    <label className="ap-field">
                      <span className="label">Legenda</span>
                      <textarea className="textarea" rows={8} value={values.legenda ?? ''} onChange={set('legenda')} maxLength={2200} />
                    </label>
                  </>
                )}
                <div className="ap-actions">
                  <button type="submit" className="btn btn-primary btn-small" disabled={busy}>
                    {busy ? 'Aprovando…' : 'Aprovar com as edições'}
                  </button>
                  <button type="button" className="btn btn-quiet btn-small" disabled={busy} onClick={() => setMode('ver')}>
                    Voltar
                  </button>
                </div>
              </form>
            )}

            {mode === 'recusar' && (
              <form
                className="ap-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void decide({ acao: 'recusar', ...(motivo.trim() ? { motivo: motivo.trim() } : {}) });
                }}
              >
                <h3>Recusar</h3>
                <label className="ap-field">
                  <span className="label">Motivo (opcional)</span>
                  <textarea className="textarea" rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={500} placeholder="O que não serviu? Ajuda o agente a acertar na próxima." />
                </label>
                {item.origem === 'sugestao' && <p className="ap-soft">Sugestões do Estrategista não guardam o motivo; a recusa vale mesmo assim.</p>}
                <div className="ap-actions">
                  <button type="submit" className="btn btn-primary btn-small" disabled={busy}>
                    {busy ? 'Recusando…' : 'Confirmar recusa'}
                  </button>
                  <button type="button" className="btn btn-quiet btn-small" disabled={busy} onClick={() => setMode('ver')}>
                    Voltar
                  </button>
                </div>
              </form>
            )}

            {error && (
              <p role="alert" className="ap-error">
                {error}
              </p>
            )}
          </>
        )}
      </div>

      <footer className="ap-drawer-foot">
        {outcome ? (
          <button type="button" className="btn btn-quiet btn-small" onClick={() => ref.current?.close()}>
            Fechar
          </button>
        ) : mode === 'ver' ? (
          <>
            <button
              type="button"
              className="btn btn-primary btn-small"
              disabled={busy || (item.editavel?.tipo === 'publicacao' && quandoInvalid)}
              onClick={() => void decide({ acao: 'aprovar', ...(planEdit ? { edicao: { quando: planEdit } } : {}) })}
            >
              {busy ? 'Salvando…' : item.tipo === 'publicacao' ? 'Aprovar e agendar' : 'Aprovar'}
            </button>
            {item.editavel && item.editavel.tipo !== 'publicacao' && (
              <button type="button" className="btn btn-quiet btn-small" disabled={busy} onClick={() => setMode('editar')}>
                Editar e aprovar
              </button>
            )}
            <button type="button" className="btn btn-quiet btn-small" disabled={busy} onClick={() => setMode('recusar')}>
              Recusar
            </button>
            <p className="ap-soft ap-foot-note">{item.tipo === 'publicacao' ? 'Aprovar agenda a publicação no horário acima; o painel publica na hora marcada.' : 'Aprovar não publica nem agenda nada.'}</p>
          </>
        ) : null}
      </footer>
    </dialog>
  );
}
