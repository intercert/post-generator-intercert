'use client';

import './aprovacoes.css';
import { useState } from 'react';
import { Hot, Sentence } from '@/components/painel/ui';
import type { InboxItem } from '@/lib/agents/inbox';
import { whenLabel } from '@/lib/agents/inbox-view';
import ArtThumb from './ArtThumb';
import { ClientBadge } from './ClientLink';
import AutonomyPanel from './AutonomyPanel';
import { decideMany, type BatchResponse, type InboxFilterState } from './inbox-client';
import ItemDrawer from './ItemDrawer';
import { useInbox } from './use-inbox';

const NO_FILTER: InboxFilterState = { agente: '', tipo: '' };

/** Aprovações: a caixa única do que os agentes produziram e espera a decisão do dono, mais a autonomia por agente. */
export default function ApprovalsView() {
  const [filter, setFilter] = useState<InboxFilterState>(NO_FILTER);
  const { data, loading, error, reload } = useInbox(filter);
  const [open, setOpen] = useState<InboxItem | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [confirming, setConfirming] = useState<'aprovar' | 'recusar' | null>(null);
  const [batching, setBatching] = useState(false);
  const [batchNote, setBatchNote] = useState<{ text: string; error: boolean } | null>(null);

  const items = data?.itens ?? [];
  const chosen = items.filter((i) => selected.includes(i.id));
  const kinds = new Set(chosen.map((i) => i.tipo));
  const sameKind = kinds.size <= 1;
  const filtered = filter.agente !== '' || filter.tipo !== '';

  function toggle(id: string) {
    setConfirming(null);
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  async function runBatch(acao: 'aprovar' | 'recusar') {
    setBatching(true);
    setBatchNote(null);
    try {
      const r: BatchResponse = await decideMany(acao, chosen.map((i) => i.id));
      const verb = acao === 'aprovar' ? (r.decididos === 1 ? 'aprovado' : 'aprovados') : r.decididos === 1 ? 'recusado' : 'recusados';
      const failed = r.resultados.filter((x) => !x.ok);
      setBatchNote({
        text: `${r.decididos} ${verb}.${acao === 'aprovar' ? ' Nada foi publicado nem agendado.' : ''}${failed.length > 0 ? ` ${failed.length} não pôde ser decidido: ${[...new Set(failed.map((f) => f.erro))].join(' ')}` : ''}`,
        error: failed.length > 0
      });
      setSelected([]);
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
    <main className="pn-page ap-page">
      <Sentence>
        {data === null ? (
          'Aprovações'
        ) : data.total === 0 ? (
          'Nada esperando você.'
        ) : (
          <>
            <Hot>{data.total === 1 ? '1 item' : `${data.total} itens`}</Hot> {data.total === 1 ? 'espera' : 'esperam'} a sua decisão.
          </>
        )}
      </Sentence>
      {data !== null && data.total > 0 && (
        <p className="ap-soft" aria-label="Pendências por origem">
          {data.porOrigem.tarefa} {data.porOrigem.tarefa === 1 ? 'tarefa' : 'tarefas'} dos agentes · {data.porOrigem.sugestao} {data.porOrigem.sugestao === 1 ? 'sugestão' : 'sugestões'} do Estrategista. Aprovar não publica nem agenda nada.
        </p>
      )}

      {data !== null && (data.total > 0 || filtered) && (
        <section className="ap-filters" aria-label="Filtros">
          <label className="ap-field">
            <span className="label">Agente</span>
            <select className="input" value={filter.agente} onChange={(e) => (setFilter({ ...filter, agente: e.target.value }), setSelected([]))}>
              <option value="">Todos</option>
              {agentOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className="ap-field">
            <span className="label">Tipo</span>
            <select className="input" value={filter.tipo} onChange={(e) => (setFilter({ ...filter, tipo: e.target.value }), setSelected([]))}>
              <option value="">Todos</option>
              {kindOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          {filtered && (
            <button type="button" className="btn btn-quiet btn-small" onClick={() => (setFilter(NO_FILTER), setSelected([]))}>
              Limpar filtros
            </button>
          )}
        </section>
      )}

      {batchNote && (
        <p role={batchNote.error ? 'alert' : 'status'} className={batchNote.error ? 'ap-error' : 'ap-ok'}>
          {batchNote.text}
        </p>
      )}

      {error ? (
        <div className="pn-empty" role="alert">
          <h2>Não consegui abrir a caixa</h2>
          <p>{error}</p>
          <div className="pn-empty-actions">
            <button type="button" className="btn btn-primary" onClick={reload}>
              Tentar de novo
            </button>
          </div>
        </div>
      ) : data === null ? (
        <div className="ap-list" aria-busy="true" aria-label="Carregando">
          {[0, 1, 2].map((n) => (
            <div key={n} className="pn-card pn-skeleton" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
          ))}
        </div>
      ) : data.total === 0 ? (
        <div className="pn-empty">
          <h2>Nada esperando você</h2>
          <p>Quando um agente terminar um post, uma pauta ou uma revisão, ele aparece aqui para você decidir. Por enquanto, pode respirar.</p>
        </div>
      ) : items.length === 0 ? (
        <div className="pn-empty">
          <h2>Nenhum item com esses filtros</h2>
          <p>Há {data.total} {data.total === 1 ? 'item esperando' : 'itens esperando'} em outros filtros.</p>
          <div className="pn-empty-actions">
            <button type="button" className="btn btn-quiet" onClick={() => (setFilter(NO_FILTER), setSelected([]))}>
              Limpar filtros
            </button>
          </div>
        </div>
      ) : (
        <>
          {chosen.length > 0 && (
            <div className="ap-batch" role="region" aria-label="Seleção em lote">
              <strong>{chosen.length === 1 ? '1 selecionado' : `${chosen.length} selecionados`}</strong>
              {!sameKind ? (
                <span className="ap-error">Escolha itens do mesmo tipo para decidir de uma vez.</span>
              ) : confirming ? (
                <>
                  <span>
                    {confirming === 'aprovar' ? 'Aprovar' : 'Recusar'} {chosen.length} {chosen.length === 1 ? 'item' : 'itens'} de {chosen[0].tipoRotulo.toLowerCase()}?{' '}
                    {confirming === 'aprovar' ? 'Nada será publicado nem agendado.' : ''}
                  </span>
                  <button type="button" className="btn btn-primary btn-small" disabled={batching} onClick={() => void runBatch(confirming)}>
                    {batching ? 'Salvando…' : 'Confirmar'}
                  </button>
                  <button type="button" className="btn btn-quiet btn-small" disabled={batching} onClick={() => setConfirming(null)}>
                    Voltar
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="btn btn-primary btn-small" onClick={() => setConfirming('aprovar')}>
                    Aprovar selecionados
                  </button>
                  <button type="button" className="btn btn-quiet btn-small" onClick={() => setConfirming('recusar')}>
                    Recusar selecionados
                  </button>
                </>
              )}
              <button type="button" className="btn btn-quiet btn-small" disabled={batching} onClick={() => (setSelected([]), setConfirming(null))}>
                Limpar seleção
              </button>
            </div>
          )}

          <ul className="ap-list" aria-busy={loading} data-stale={loading}>
            {items.map((item) => (
              <li key={item.id} className="pn-card ap-card" data-origin={item.origem}>
                <label className="ap-pick">
                  <input type="checkbox" checked={selected.includes(item.id)} onChange={() => toggle(item.id)} aria-label={`Selecionar “${item.titulo}”`} />
                </label>
                <div className="ap-card-main">
                  <p className="ap-kicker">
                    <span className="ap-chip">{item.agenteNome}</span>
                    <span className="ap-chip" data-kind={item.tipo}>
                      {item.tipoRotulo}
                    </span>
                    <time dateTime={item.criadoEm}>{whenLabel(item.criadoEm)}</time>
                  </p>
                  <h2 className="ap-card-title">{item.titulo}</h2>
                  <p className="ap-summary">{item.resumo}</p>
                  <ClientBadge status={item.cliente} />
                  {item.conteudo.imagem && <ArtThumb imagem={item.conteudo.imagem} />}
                </div>
                <button type="button" className="btn btn-quiet btn-small" onClick={() => setOpen(item)} aria-label={`Abrir “${item.titulo}”`}>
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
