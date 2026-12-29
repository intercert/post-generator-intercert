'use client';

import Link from 'next/link';
import PageHeader from '@/components/ui/PageHeader';
import { useState } from 'react';
import { usePrepareApproved, usePrepareItems } from '@/hooks/use-prepare';
import { batchWords } from '@/lib/prepare/batch-words';
import Hot from '@/components/ui/Hot';
import Sentence from '@/components/ui/Sentence';
import type { InboxItem } from '@/lib/agents/inbox';
import { clientReplies } from '@/lib/agents/client-approval-view';
import { stepOfResult, type NextStep } from '@/lib/agents/next-step';
import NextStepBlock from '@/components/ui/NextStepBlock';
import { whenLabel } from '@/lib/agents/inbox-view';
import ArtThumb from './_components/ArtThumb';
import { ClientBadge } from './_components/ClientLink';
import AutonomyPanel from './_components/AutonomyPanel';
import { BATCH_MAX } from '@/lib/agents/decide-limits';
import { decideMany, type BatchResponse, type InboxFilterState } from '@/lib/agents/inbox-client';
import ItemDrawer from './_components/ItemDrawer';
import { FORM_INPUT, FORM_LABEL, PAGE, btn } from '@/styles/agencia';
import { EMPTY, EMPTY_ACTIONS, EMPTY_TEXT, EMPTY_TITLE, ERROR, FIELD, KICKER, OK, PN_CARD, SKELETON, SOFT } from '@/styles/aprovacoes';
import { useInbox } from './use-inbox';

/** Pílula do agente e do tipo no cartão. */
const CHIP = 'px-2.5 py-0.5 border border-line rounded-full bg-surface-high text-ink font-sans text-[0.75rem] font-medium';

const NO_FILTER: InboxFilterState = { agente: '', tipo: '' };

/** Aprovações: a caixa única do que os agentes produziram e espera a decisão do dono, mais a autonomia por agente. */
export default function ApprovalsView() {
  const [filter, setFilter] = useState<InboxFilterState>(NO_FILTER);
  const preparing = usePrepareItems();
  const inQueue = preparing.filter((i) => i.status === 'na-fila' || i.status === 'preparando').length;
  const failed = preparing.filter((i) => i.status === 'falhou').length;
  // Cada imagem que termina (ou falha) relê a caixa, para o plano aparecer sozinho
  const { data, loading, error, reload } = useInbox(filter, preparing.filter((i) => i.status === 'pronto' || i.status === 'falhou').length);
  const [open, setOpen] = useState<InboxItem | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [confirming, setConfirming] = useState<'aprovar' | 'recusar' | null>(null);
  const [batching, setBatching] = useState(false);
  const [batchNote, setBatchNote] = useState<{ text: string; error: boolean } | null>(null);

  const [nextSteps, setNextSteps] = useState<Array<{ id: string; titulo: string; step: NextStep }>>([]);

  const prepareApproved = usePrepareApproved();
  const items = data?.itens ?? [];
  const replies = clientReplies(items);
  const chosen = items.filter((i) => selected.includes(i.id));
  const kinds = new Set(chosen.map((i) => i.tipo));
  const sameKind = kinds.size <= 1;
  const filtered = filter.agente !== '' || filter.tipo !== '';
  const words = batchWords(chosen);
  // Atalhos de seleção: as pautas para gerar e as publicações para aprovar, cada grupo de uma vez
  const groups = [
    { rotulo: 'pautas', ids: items.filter((i) => i.origem === 'sugestao').map((i) => i.id) },
    { rotulo: 'publicações prontas', ids: items.filter((i) => i.tipo === 'publicacao').map((i) => i.id) }
  ].filter((g) => g.ids.length > 0);

  function selectGroup(ids: string[]) {
    setConfirming(null);
    setSelected(ids.slice(0, BATCH_MAX));
  }

  function toggle(id: string) {
    setConfirming(null);
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  async function runBatch(acao: 'aprovar' | 'recusar') {
    setBatching(true);
    setBatchNote(null);
    setNextSteps([]);
    try {
      const r: BatchResponse = await decideMany(acao, chosen.map((i) => i.id));
      const done = batchWords(chosen).feito;
      const verb = acao === 'aprovar' ? (r.decididos === 1 ? 'aprovado' : 'aprovados') : r.decididos === 1 ? 'recusado' : 'recusados';
      const failed = r.resultados.filter((x) => !x.ok);
      setBatchNote({
        text: `${r.decididos} ${verb}.${acao === 'aprovar' ? done : ''}${failed.length > 0 ? ` ${failed.length} não pôde ser decidido: ${[...new Set(failed.map((f) => f.erro))].join(' ')}` : ''}`,
        error: failed.length > 0
      });
      const started = await prepareApproved(r.resultados);
      if (started > 0) {
        setBatchNote((note) => note && { ...note, text: `${note.text} ${started === 1 ? '1 imagem está sendo gerada' : `${started} imagens estão sendo geradas`}; mantenha o sistema aberto.` });
      }
      setSelected([]);
      setNextSteps(
        r.resultados.flatMap((x) => {
          const step = x.ok && x.estado === 'aprovada' && !x.id.startsWith('sugestao:') ? stepOfResult(x) : null;
          return step ? [{ id: x.id, titulo: chosen.find((i) => i.id === x.id)?.titulo ?? '', step }] : [];
        })
      );
    } catch (e) {
      setBatchNote({ text: e instanceof Error ? e.message : 'Não foi possível decidir os itens.', error: true });
    } finally {
      setBatching(false);
      setConfirming(null);
      reload();
    }
  }

  const agentOptions = withCurrent(data?.filtros.agentes.map((a) => ({ id: a.id, label: `${a.nome} (${a.total})` })) ?? [], filter.agente);
  const kindOptions = withCurrent(data?.filtros.tipos.map((t) => ({ id: t.id, label: `${t.rotulo} (${t.total})` })) ?? [], filter.tipo);

  return (
    <main className={PAGE}>
      <PageHeader href="/aprovacoes" />
      <Sentence>
        {data === null ? (
          'Carregando…'
        ) : data.total === 0 ? (
          'Nada esperando você.'
        ) : (
          <>
            <Hot>{data.total === 1 ? '1 item' : `${data.total} itens`}</Hot> {data.total === 1 ? 'espera' : 'esperam'} a sua decisão.
          </>
        )}
      </Sentence>
      {data !== null && data.total > 0 && (
        <p className={SOFT} aria-label="Pendências por origem">
          {data.porOrigem.tarefa} {data.porOrigem.tarefa === 1 ? 'tarefa' : 'tarefas'} dos agentes · {data.porOrigem.sugestao} {data.porOrigem.sugestao === 1 ? 'sugestão' : 'sugestões'} do Estrategista. Nada é publicado nem agendado sem a sua aprovação.
        </p>
      )}

      {data !== null && (data.total > 0 || filtered) && (
        <section className="flex flex-wrap items-end gap-x-4 gap-y-3" aria-label="Filtros">
          <label className={`${FIELD} min-w-[200px]`}>
            <span className={FORM_LABEL}>Agente</span>
            <select className={FORM_INPUT} value={filter.agente} onChange={(e) => (setFilter({ ...filter, agente: e.target.value }), setSelected([]))}>
              <option value="">Todos</option>
              {agentOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className={`${FIELD} min-w-[200px]`}>
            <span className={FORM_LABEL}>Tipo</span>
            <select className={FORM_INPUT} value={filter.tipo} onChange={(e) => (setFilter({ ...filter, tipo: e.target.value }), setSelected([]))}>
              <option value="">Todos</option>
              {kindOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          {filtered && (
            <button type="button" className={btn('quiet', 'sm')} onClick={() => (setFilter(NO_FILTER), setSelected([]))}>
              Limpar filtros
            </button>
          )}
        </section>
      )}

      {batchNote && (
        <p role={batchNote.error ? 'alert' : 'status'} className={batchNote.error ? ERROR : OK}>
          {batchNote.text}
        </p>
      )}

      {inQueue > 0 && (
        <p className={SOFT} role="status">
          {inQueue === 1 ? 'Gerando 1 imagem' : `Gerando ${inQueue} imagens`}… As publicações aparecem aqui conforme ficam prontas. Não feche o sistema.
        </p>
      )}
      {failed > 0 && (
        <p className={ERROR} role="alert">
          {failed === 1 ? '1 imagem não deu certo' : `${failed} imagens não deram certo`}. Veja o motivo no sino, no topo.
        </p>
      )}

      {nextSteps.length > 0 && (
        <section className="flex flex-col gap-3 p-4 border border-line rounded-(--radius-card) bg-surface" aria-label="Próximos passos">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-[1.0625rem] font-semibold">Próximos passos</h2>
            <button type="button" className={btn('quiet', 'sm')} onClick={() => setNextSteps([])}>
              Dispensar
            </button>
          </div>
          <ul className="flex flex-col gap-3 m-0 p-0 list-none">
            {nextSteps.map((n) => (
              <li key={n.id} className="flex flex-col items-start gap-2 pt-3 border-t border-line">
                <strong className="[overflow-wrap:anywhere]">{n.titulo}</strong>
                <NextStepBlock step={n.step} onArtDone={reload} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {replies.length > 0 && (
        <section className="flex flex-col items-start gap-2 p-4 border border-warn rounded-(--radius-card) bg-warn-wash" aria-label="Respostas do cliente">
          <h2 className="font-display text-[1.0625rem] font-semibold">
            {replies.length === 1 ? 'O cliente respondeu 1 item' : `O cliente respondeu ${replies.length} itens`}: falta a sua decisão.
          </h2>
          {replies.map((item) => (
            <button key={item.id} type="button" className={`${btn('quiet', 'sm')} text-left [overflow-wrap:anywhere]`} onClick={() => setOpen(item)}>
              {item.cliente?.estado === 'ajustes' ? 'Pediu ajustes' : 'Aprovou'}: {item.titulo}
            </button>
          ))}
        </section>
      )}

      {error ? (
        <div className={EMPTY} role="alert">
          <h2 className={EMPTY_TITLE}>Não consegui abrir a caixa</h2>
          <p className={EMPTY_TEXT}>{error}</p>
          <div className={EMPTY_ACTIONS}>
            <button type="button" className={btn('primary')} onClick={reload}>
              Tentar de novo
            </button>
          </div>
        </div>
      ) : data === null ? (
        <div className="flex flex-col gap-3 m-0 p-0 list-none" aria-busy="true" aria-label="Carregando">
          {[0, 1, 2].map((n) => (
            <div key={n} className={`${PN_CARD} gap-3`} aria-hidden="true">
              <i className={`${SKELETON} h-4 w-[40%]`} />
              <i className={`${SKELETON} h-7 w-[24%]`} />
              <i className={`${SKELETON} h-24 w-full`} />
            </div>
          ))}
        </div>
      ) : data.total === 0 ? (
        <div className={EMPTY}>
          <h2 className={EMPTY_TITLE}>Nada esperando você</h2>
          <p className={EMPTY_TEXT}>Quando um agente terminar um post, uma pauta ou uma revisão, ele aparece aqui para você decidir. Para ter o que aprovar, peça algo à equipe.</p>
          <div className={EMPTY_ACTIONS}>
            <Link className={btn('primary')} href="/?modo=pedir">
              Pedir à equipe
            </Link>
            <Link className={btn('quiet')} href="/calendario">
              Ver o Calendário
            </Link>
          </div>
        </div>
      ) : items.length === 0 ? (
        <div className={EMPTY}>
          <h2 className={EMPTY_TITLE}>Nenhum item com esses filtros</h2>
          <p className={EMPTY_TEXT}>Há {data.total} {data.total === 1 ? 'item esperando' : 'itens esperando'} em outros filtros.</p>
          <div className={EMPTY_ACTIONS}>
            <button type="button" className={btn('quiet')} onClick={() => (setFilter(NO_FILTER), setSelected([]))}>
              Limpar filtros
            </button>
          </div>
        </div>
      ) : (
        <>
          {groups.length > 0 && (
            <div className="flex flex-wrap gap-2" aria-label="Selecionar">
              {groups.map((g) => (
                <button key={g.rotulo} type="button" className={btn('quiet', 'sm')} disabled={batching} onClick={() => selectGroup(g.ids)}>
                  Selecionar {g.rotulo} ({g.ids.length})
                </button>
              ))}
            </div>
          )}

          {chosen.length > 0 && (
            <div className="sticky top-2 z-2 flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 border border-accent rounded-(--radius-control) bg-accent-wash text-[0.875rem]" role="region" aria-label="Seleção em lote">
              <strong>{chosen.length === 1 ? '1 selecionado' : `${chosen.length} selecionados`}</strong>
              {!sameKind ? (
                <span className={ERROR}>Escolha itens do mesmo tipo para decidir de uma vez.</span>
              ) : confirming ? (
                <>
                  <span>
                    {confirming === 'aprovar' ? `${words.pergunta} ${words.aviso}` : `Recusar ${chosen.length} ${chosen.length === 1 ? 'item' : 'itens'} de ${chosen[0].tipoRotulo.toLowerCase()}?`}
                  </span>
                  <button type="button" className={btn('primary', 'sm')} disabled={batching} onClick={() => void runBatch(confirming)}>
                    {batching ? 'Salvando…' : 'Confirmar'}
                  </button>
                  <button type="button" className={btn('quiet', 'sm')} disabled={batching} onClick={() => setConfirming(null)}>
                    Voltar
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className={btn('primary', 'sm')} onClick={() => setConfirming('aprovar')}>
                    {words.botao}
                  </button>
                  <button type="button" className={btn('quiet', 'sm')} onClick={() => setConfirming('recusar')}>
                    Recusar selecionados
                  </button>
                </>
              )}
              <button type="button" className={btn('quiet', 'sm')} disabled={batching} onClick={() => (setSelected([]), setConfirming(null))}>
                Limpar seleção
              </button>
            </div>
          )}

          <ul className="flex flex-col gap-3 m-0 p-0 list-none data-[stale=true]:opacity-60" aria-busy={loading} data-stale={loading}>
            {items.map((item) => (
              <li
                key={item.id}
                className="relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 min-w-0 px-5 py-4 overflow-hidden border border-line rounded-(--radius-card) bg-surface max-[641px]:grid-cols-[auto_minmax(0,1fr)]"
                data-origin={item.origem}
              >
                <label className="grid place-items-center size-11 cursor-pointer">
                  <input className="size-[18px] accent-accent" type="checkbox" checked={selected.includes(item.id)} onChange={() => toggle(item.id)} aria-label={`Selecionar “${item.titulo}”`} />
                </label>
                <div className="flex flex-col gap-1.5 min-w-0">
                  <p className={KICKER}>
                    <span className={CHIP}>{item.agenteNome}</span>
                    <span className={`${CHIP} data-[kind=post]:border-[color-mix(in_srgb,var(--accent)_50%,var(--line))]`} data-kind={item.tipo}>
                      {item.tipoRotulo}
                    </span>
                    <time dateTime={item.criadoEm}>{whenLabel(item.criadoEm)}</time>
                  </p>
                  <h2 className="font-display text-[1.0625rem] font-semibold [overflow-wrap:anywhere]">{item.titulo}</h2>
                  <p className="line-clamp-2 text-muted text-[0.875rem]">{item.resumo}</p>
                  <ClientBadge status={item.cliente} />
                  {item.conteudo.imagem && <ArtThumb imagem={item.conteudo.imagem} />}
                </div>
                <button type="button" className={`${btn('quiet', 'sm')} max-[641px]:col-2 max-[641px]:justify-self-start`} onClick={() => setOpen(item)} aria-label={`Abrir “${item.titulo}”`}>
                  Abrir
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <AutonomyPanel />

      {open && <ItemDrawer key={open.id} item={open} onDecided={reload} onClientLinkChanged={reload} onClose={() => setOpen(null)} />}
    </main>
  );
}

/** As opções do filtro, mais a escolhida agora mesmo que já não tenha item (para o campo não ficar sem valor). */
function withCurrent(options: Array<{ id: string; label: string }>, current: string): Array<{ id: string; label: string }> {
  return current === '' || options.some((o) => o.id === current) ? options : [...options, { id: current, label: current }];
}
