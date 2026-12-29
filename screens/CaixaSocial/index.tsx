'use client';

import { useMemo, useState } from 'react';
import { useFillHeight } from '@/hooks/use-fill-height';
import type { CaixaKind } from '@/lib/inbox-social/types';
import { cn } from '@/lib/utils';
import { BTN_QUIET_SM, PN_CARD_BASE, PN_NOTE, PN_TAB, PN_TABS } from '@/styles/painel';
import { TOUCH } from '@/styles/touch';
import { loadComments, loadConversations } from './caixa-client';
import InboxList from './_components/InboxList';
import Notice from './_components/Notice';
import Thread from './_components/Thread';
import { fromComment, fromConversation, visibleItems, type Filter } from './inbox-view';
import { useList } from './use-list';
import { useReplies } from './use-replies';

const PANEL = `${PN_CARD_BASE} border-line min-h-0`;
const FILTER =
  'cursor-pointer rounded-full border border-line bg-transparent px-3 py-1 text-[0.8125rem] text-ink aria-pressed:border-accent-text aria-pressed:bg-accent-wash aria-pressed:font-semibold';

const TABS: ReadonlyArray<{ id: CaixaKind; label: string }> = [
  { id: 'comentario', label: 'Comentários' },
  { id: 'direct', label: 'Direct' }
];
const FILTERS: ReadonlyArray<{ id: Filter; label: string }> = [
  { id: 'pendente', label: 'Para responder' },
  { id: 'todos', label: 'Todos' }
];
const EMPTY: Record<CaixaKind, Record<Filter, string>> = {
  comentario: { pendente: 'Nenhum comentário esperando resposta nos posts recentes.', todos: 'Nenhum comentário nos posts recentes.' },
  direct: { pendente: 'Nenhuma conversa esperando resposta.', todos: 'Nenhuma conversa recente.' }
};

/**
 * Comentários e Direct do Instagram como caixa de entrada: a lista à esquerda e a conversa aberta à direita (no celular, uma
 * de cada vez). A IA sugere, o dono revisa e envia. Não há resposta automática.
 */
export default function CaixaSocial() {
  const [tab, setTab] = useState<CaixaKind>('comentario');
  // O Direct só consulta a Meta depois de aberto pela primeira vez
  const [seenDirect, setSeenDirect] = useState(false);
  const [filter, setFilter] = useState<Filter>('pendente');
  const [chosenId, setChosenId] = useState<string | null>(null);
  const comments = useList(loadComments, true);
  const conversations = useList(loadConversations, seenDirect);
  const replies = useReplies();
  const { ref, height } = useFillHeight();

  const items = useMemo(
    () => ({ comentario: comments.data?.comentarios.map(fromComment) ?? null, direct: conversations.data?.conversas.map(fromConversation) ?? null }),
    [comments.data, conversations.data]
  );
  const { data, error, loading, readAt, reload } = tab === 'comentario' ? comments : conversations;
  const shown = visibleItems(items[tab] ?? [], filter, chosenId);
  const chosen = shown.find((i) => i.id === chosenId);
  const open = chosen ?? shown[0];

  return (
    <main ref={ref} style={{ height }} className={cn('mx-auto flex min-h-[460px] w-full max-w-[1360px] gap-3 px-[clamp(8px,2vw,24px)] pt-3', TOUCH)}>
      <section className={cn(PANEL, 'w-full', open && 'flex-none md:w-[340px]', chosen && 'max-md:hidden')} aria-label="Caixa de entrada">
        <div className="flex min-h-0 flex-1 flex-col gap-3 p-3">
          <div className="flex items-center justify-between gap-2 px-1 pt-1">
            <h1 className="font-display text-[1.25rem] font-semibold">Comentários e Direct</h1>
            <button type="button" className={BTN_QUIET_SM} onClick={() => void reload()} disabled={loading}>
              {loading ? 'Lendo…' : 'Atualizar'}
            </button>
          </div>
          <div className={cn(PN_TABS, 'flex w-full flex-none', open ? '' : 'md:max-w-[316px]')} role="tablist" aria-label="Tipo de contato">
            {TABS.map((t) => {
              const waiting = items[t.id]?.filter((i) => i.situacao === 'pendente').length ?? 0;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  id={`aba-${t.id}`}
                  aria-selected={tab === t.id}
                  aria-controls="caixa-lista"
                  className={cn(PN_TAB, 'min-h-8 flex-1 justify-center gap-1.5 max-[899px]:flex-1')}
                  onClick={() => {
                    setTab(t.id);
                    setChosenId(null);
                    if (t.id === 'direct') setSeenDirect(true);
                  }}
                >
                  {t.label}
                  {waiting > 0 && (
                    <span className="font-mono text-[0.75rem]">
                      {waiting}
                      <span className="sr-only"> para responder</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="flex flex-none gap-1.5" role="group" aria-label="Mostrar">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                className={FILTER}
                aria-pressed={filter === f.id}
                onClick={() => {
                  setFilter(f.id);
                  setChosenId(null);
                }}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div role="tabpanel" id="caixa-lista" aria-labelledby={`aba-${tab}`} className="flex min-h-0 flex-1 flex-col gap-2" aria-busy={loading}>
            {(error || (data?.avisos.length ?? 0) > 0) && (
              <div className="flex max-h-[60%] max-w-[72ch] flex-none flex-col gap-2 overflow-y-auto">
                {error && <Notice tone="erro" message={error} />}
                {data?.avisos.map((a) => <Notice key={a} tone="aviso" message={a} />)}
              </div>
            )}
            {!data && loading && !error && (
              <div className="flex flex-col gap-1" role="status">
                <span className="sr-only">Lendo o Instagram…</span>
                {[0, 1, 2, 3, 4].map((i) => (
                  <div key={i} className="flex items-center gap-3 px-3 py-2.5 motion-safe:animate-pulse" aria-hidden="true">
                    <span className="size-10 flex-none rounded-full bg-surface-variant" />
                    <span className="flex max-w-60 flex-1 flex-col gap-2">
                      <span className="h-3 w-2/5 rounded bg-surface-variant" />
                      <span className="h-3 w-4/5 rounded bg-surface-variant" />
                    </span>
                  </div>
                ))}
              </div>
            )}
            {data && !error && shown.length === 0 && (
              <div className="m-auto flex max-w-[36ch] flex-col gap-1 p-6 text-center">
                <p className="font-semibold">{filter === 'pendente' ? 'Tudo em dia' : 'Nada por aqui'}</p>
                <p className={PN_NOTE}>{EMPTY[tab][filter]}</p>
              </div>
            )}
            {shown.length > 0 && <InboxList items={shown} openId={open?.id ?? null} chosen={chosen !== undefined} readAt={readAt} onOpen={setChosenId} />}
          </div>
        </div>
      </section>

      {open && (
        <section data-conversation={chosen ? '' : undefined} className={cn(PANEL, 'flex-1', !chosen && 'max-md:hidden')} aria-label="Conversa aberta">
          <Thread
            key={open.id}
            item={open}
            reply={replies.replyOf(open.id)}
            onWrite={(texto) => {
              setChosenId(open.id);
              replies.write(open.id, texto);
            }}
            onAsk={() => {
              setChosenId(open.id);
              void replies.ask(open);
            }}
            onSend={() => void replies.send(open, replies.replyOf(open.id).texto, () => void reload())}
            onBack={() => setChosenId(null)}
            onLeadCreated={() => void reload()}
            onMarked={() => {
              setChosenId(null);
              void reload();
            }}
          />
        </section>
      )}
    </main>
  );
}
