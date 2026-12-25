'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useAccountData } from '@/hooks/use-account-data';
import { apiJson, errorFrom, jsonRequest, readKeepAliveJson } from '@/lib/api-client';
import { CHAT_AGENTS, chatAgent, type ChatAgentId } from '@/lib/products/agents';
import { QUESTION_MAX, type Message, type Product, type ProductData } from '@/lib/products/chat';
import { BTN_PRIMARY, BTN_QUIET, BTN_QUIET_DANGER, BTN_QUIET_SM, ERROR_BOX, INPUT, PN_NOTE } from '@/styles/painel';
import { useProducts } from '../../context';
import ProductForm from '../ProductForm';
import Trail from '../Trail';
import { useTrail } from '../../use-trail';
import { STARTERS } from './starters';
import type { ChatData, ProductChatProps } from './types';

const WHO = 'text-[0.75rem] font-semibold text-muted';
const TEXT = 'mt-1 break-words whitespace-pre-wrap leading-relaxed';
const MSG_OWNER = 'max-w-[min(85%,60ch)] self-end rounded-[18px] bg-accent-wash px-4 py-2.5';
const MSG_AGENT = 'w-full max-w-[72ch] self-start';
const AGENT =
  'flex-none cursor-pointer rounded-full border border-line bg-transparent px-3 py-1 text-[0.8125rem] whitespace-nowrap aria-pressed:border-accent-text aria-pressed:bg-accent-wash aria-pressed:font-semibold disabled:cursor-default';

export default function ProductChat({ id }: ProductChatProps) {
  const { state, reload } = useAccountData<ChatData>(`/api/produtos/${id}`);

  if (state.status === 'loading') return <p className={`${PN_NOTE} p-5`}>Carregando a conversa…</p>;
  if (state.status === 'error') {
    return (
      <div className="flex flex-col items-start gap-3 p-5" role="alert">
        <p className={ERROR_BOX}>{state.message}</p>
        <div className="flex gap-2">
          <button type="button" className={BTN_PRIMARY} onClick={reload}>
            Tentar de novo
          </button>
          <Link className={BTN_QUIET} href="/produtos">
            Voltar aos produtos
          </Link>
        </div>
      </div>
    );
  }
  return <Chat initial={state.data} />;
}

function Chat({ initial }: { initial: ChatData }) {
  const router = useRouter();
  const { reload: reloadList } = useProducts();
  const [product, setProduct] = useState(initial.produto);
  const [messages, setMessages] = useState(initial.mensagens);
  const [agent, setAgent] = useState<ChatAgentId>(initial.mensagens.at(-1)?.agente ?? 'geral');
  const [draft, setDraft] = useState('');
  const [waiting, setWaiting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [showTrail, setShowTrail] = useState(false);
  const trail = useTrail(initial.produto.id);
  const [confirming, setConfirming] = useState(false);
  const thread = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  // Ao esperar, vai ao fim; quando a resposta chega, mostra o começo dela, que é por onde se lê
  useEffect(() => {
    const el = thread.current;
    if (!el) return;
    const last = el.querySelector<HTMLElement>('[data-last]');
    el.scrollTop = waiting === null && last ? last.offsetTop - 12 : el.scrollHeight;
  }, [messages.length, waiting, editing, showTrail]);

  async function send(e?: FormEvent) {
    e?.preventDefault();
    const texto = draft.trim();
    if (!texto || waiting !== null) return;
    setWaiting(texto);
    setDraft('');
    setError(null);
    try {
      const fallback = 'O agente não conseguiu responder.';
      const res = await fetch(`/api/produtos/${product.id}/conversa`, jsonRequest('POST', { agente: agent, texto }));
      if (!res.ok) throw new Error(await errorFrom(res, fallback));
      const { mensagens } = await readKeepAliveJson<{ mensagens: Message[] }>(res, fallback);
      setMessages((all) => [...all, ...mensagens]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'O agente não conseguiu responder.');
      // A pergunta volta à caixa para não se perder
      setDraft(texto);
    }
    setWaiting(null);
  }

  function start(agente: ChatAgentId, texto: string) {
    setAgent(agente);
    setDraft(texto);
    box.current?.focus();
  }

  async function save(data: ProductData) {
    const { produto } = await apiJson<{ produto: Product }>(`/api/produtos/${product.id}`, jsonRequest('PATCH', data));
    setProduct(produto);
    setEditing(false);
    reloadList();
  }

  async function remove() {
    setError(null);
    try {
      await apiJson(`/api/produtos/${product.id}`, jsonRequest('DELETE'));
      reloadList();
      router.push('/produtos');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível apagar.');
    }
  }

  return (
    <>
      <header className="flex flex-none items-center gap-3 border-b border-line px-4 py-2.5">
        <Link className={`${BTN_QUIET_SM} md:hidden`} href="/produtos" aria-label="Voltar aos produtos">
          ←
        </Link>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-[1.125rem] font-semibold">{product.nome}</h2>
          {product.preco ? <p className="truncate text-[0.8125rem] text-muted">{product.preco}</p> : null}
        </div>
        <button
          type="button"
          className={`${BTN_QUIET_SM} xl:hidden`}
          aria-pressed={showTrail}
          onClick={() => {
            setShowTrail((v) => !v);
            setEditing(false);
          }}
        >
          {showTrail ? 'Conversa' : 'Trilha'}
        </button>
        <button
          type="button"
          className={BTN_QUIET_SM}
          aria-pressed={editing}
          onClick={() => {
            setEditing((v) => !v);
            setShowTrail(false);
          }}
        >
          {editing ? 'Voltar à conversa' : 'Ficha'}
        </button>
      </header>

      <div className="flex min-h-0 flex-1">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">

      {showTrail ? (
        <div className="min-h-0 flex-1 overflow-y-auto xl:hidden">
          <Trail controller={trail} />
        </div>
      ) : null}
      {editing ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          <p className={`${PN_NOTE} mb-4`}>É desta ficha que os agentes tiram o preço, o público e as regras.</p>
          <ProductForm initial={product} submitLabel="Salvar ficha" onSubmit={save} onCancel={() => setEditing(false)} />
          <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-line pt-4">
            {confirming ? (
              <>
                <span className={PN_NOTE}>Apaga o produto e a conversa inteira. Confirma?</span>
                <button type="button" className={BTN_QUIET_DANGER} onClick={remove}>
                  Apagar
                </button>
                <button type="button" className={BTN_QUIET} onClick={() => setConfirming(false)}>
                  Manter
                </button>
              </>
            ) : (
              <button type="button" className={BTN_QUIET_DANGER} onClick={() => setConfirming(true)}>
                Apagar produto
              </button>
            )}
            {error ? (
              <p className={ERROR_BOX} role="alert">
                {error}
              </p>
            ) : null}
          </div>
        </div>
      ) : (
        <div className={showTrail ? 'hidden min-h-0 flex-1 flex-col xl:flex' : 'flex min-h-0 flex-1 flex-col'}>
          <div ref={thread} className="relative flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 py-4" aria-live="polite">
            {messages.length === 0 && waiting === null ? (
              <div className="my-auto flex flex-col items-center gap-4 text-center">
                <h3 className="font-display text-[1.25rem] font-semibold">Por onde quer começar?</h3>
                <div className="grid w-full max-w-xl gap-2 sm:grid-cols-2">
                  {STARTERS.map((s) => (
                    <button key={s.titulo} type="button" className="cursor-pointer rounded-[14px] border border-line bg-transparent px-4 py-3 text-left hover:border-accent-text" onClick={() => start(s.agente, s.texto)}>
                      <span className="block text-[0.9375rem] font-semibold">{s.titulo}</span>
                      <span className="block text-[0.8125rem] text-muted">com o {chatAgent(s.agente).nome}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            {messages.map((m, i) => (
              <div key={m.id} data-last={i === messages.length - 1 || undefined} className={m.autor === 'dono' ? MSG_OWNER : MSG_AGENT}>
                <span className={WHO}>{m.autor === 'dono' ? `Você → ${chatAgent(m.agente).nome}` : chatAgent(m.agente).nome}</span>
                <p className={TEXT}>{m.texto}</p>
              </div>
            ))}
            {waiting !== null ? (
              <>
                <div className={MSG_OWNER}>
                  <span className={WHO}>Você → {chatAgent(agent).nome}</span>
                  <p className={TEXT}>{waiting}</p>
                </div>
                <p className={`${PN_NOTE} animate-pulse`}>{chatAgent(agent).nome} está respondendo…</p>
              </>
            ) : null}
          </div>

          <form className="flex flex-none flex-col gap-2 border-t border-line p-3" onSubmit={send}>
            {error ? (
              <p className={ERROR_BOX} role="alert">
                {error}
              </p>
            ) : null}
            <div className="flex flex-none gap-1.5 overflow-x-auto [scrollbar-width:none]" role="group" aria-label="Quem responde">
              {CHAT_AGENTS.map((a) => (
                <button key={a.id} type="button" className={AGENT} aria-pressed={agent === a.id} disabled={waiting !== null} onClick={() => setAgent(a.id)} title={a.descricao}>
                  {a.nome}
                </button>
              ))}
            </div>
            <div className="flex items-end gap-2">
              <textarea
                ref={box}
                className={`${INPUT} max-h-40 min-w-0 flex-1 resize-none [field-sizing:content]`}
                aria-label="Sua pergunta"
                rows={1}
                maxLength={QUESTION_MAX}
                value={draft}
                readOnly={waiting !== null}
                placeholder={`Pergunte ao ${chatAgent(agent).nome}…`}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void send();
                  }
                }}
              />
              <button type="submit" className={BTN_PRIMARY} disabled={waiting !== null || !draft.trim()}>
                Enviar
              </button>
            </div>
          </form>
        </div>
      )}
        </div>
        <aside className="w-72 flex-none overflow-y-auto border-l border-line max-xl:hidden" aria-label="Trilha do produto">
          <Trail controller={trail} />
        </aside>
      </div>
    </>
  );
}
