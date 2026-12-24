'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useAccountData } from '@/hooks/use-account-data';
import Card from '@/components/ui/Card';
import ProductForm from '@/components/ui/ProductForm';
import SkeletonCard from '@/components/ui/SkeletonCard';
import { apiJson, errorFrom, jsonRequest, readKeepAliveJson } from '@/lib/api-client';
import { CHAT_AGENTS, chatAgent, type ChatAgentId } from '@/lib/products/agents';
import { QUESTION_MAX, type Message, type Product, type ProductData } from '@/lib/products/chat';
import { BTN_PRIMARY, BTN_QUIET, BTN_QUIET_DANGER, ERROR_BOX, INPUT, PN_BAR, PN_BAR_START, PN_EMPTY, PN_EMPTY_ACTIONS, PN_EMPTY_H2, PN_EMPTY_P, PN_NOTE, PN_PAGE } from '@/styles/painel';

const ACTIONS = 'flex flex-wrap items-center gap-2';
const MSG = 'max-w-[min(100%,76ch)] rounded-[14px] border border-line px-3.5 py-2.5';
const MSG_OWNER = `${MSG} self-end bg-accent-wash`;
const MSG_AGENT = `${MSG} self-start`;
const WHO = 'text-[0.75rem] font-semibold text-muted';
const TEXT = 'mt-1 break-words whitespace-pre-wrap';
const AGENT =
  'cursor-pointer rounded-full border border-line bg-transparent px-3 py-1.5 text-[0.875rem] aria-pressed:border-accent-text aria-pressed:bg-accent-wash aria-pressed:font-semibold disabled:cursor-default';

type Data = { produto: Product; mensagens: Message[] };

export default function ProductChat({ id }: { id: string }) {
  const { state, reload } = useAccountData<Data>(`/api/produtos/${id}`);

  if (state.status === 'loading') {
    return (
      <main className={PN_PAGE}>
        <SkeletonCard />
      </main>
    );
  }
  if (state.status === 'error') {
    return (
      <main className={PN_PAGE}>
        <div className={PN_EMPTY} role="alert">
          <h2 className={PN_EMPTY_H2}>Não foi possível abrir o produto</h2>
          <p className={PN_EMPTY_P}>{state.message}</p>
          <div className={PN_EMPTY_ACTIONS}>
            <button type="button" className={BTN_PRIMARY} onClick={reload}>
              Tentar de novo
            </button>
            <Link className={BTN_QUIET} href="/produtos">
              Voltar aos produtos
            </Link>
          </div>
        </div>
      </main>
    );
  }
  return <Chat initial={state.data} />;
}

function Chat({ initial }: { initial: Data }) {
  const router = useRouter();
  const [product, setProduct] = useState(initial.produto);
  const [messages, setMessages] = useState(initial.mensagens);
  const [agent, setAgent] = useState<ChatAgentId>('geral');
  const [draft, setDraft] = useState('');
  const [waiting, setWaiting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [messages.length, waiting]);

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

  async function save(data: ProductData) {
    const { produto } = await apiJson<{ produto: Product }>(`/api/produtos/${product.id}`, jsonRequest('PATCH', data));
    setProduct(produto);
    setEditing(false);
  }

  async function remove() {
    setError(null);
    try {
      await apiJson(`/api/produtos/${product.id}`, jsonRequest('DELETE'));
      router.push('/produtos');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível apagar.');
    }
  }

  return (
    <main className={PN_PAGE}>
      <section className={PN_BAR} aria-label="Produto">
        <div className={PN_BAR_START}>
          <Link className={BTN_QUIET} href="/produtos">
            Produtos
          </Link>
          <h1 className="font-display text-[1.25rem] font-semibold break-words">{product.nome}</h1>
        </div>
        <div className={ACTIONS}>
          <button type="button" className={BTN_QUIET} onClick={() => setEditing((v) => !v)}>
            Editar ficha
          </button>
          {confirming ? (
            <>
              <span className={PN_NOTE}>Apaga o produto e a conversa. Confirma?</span>
              <button type="button" className={BTN_QUIET_DANGER} onClick={remove}>
                Apagar
              </button>
              <button type="button" className={BTN_QUIET} onClick={() => setConfirming(false)}>
                Manter
              </button>
            </>
          ) : (
            <button type="button" className={BTN_QUIET} onClick={() => setConfirming(true)}>
              Apagar
            </button>
          )}
        </div>
      </section>

      {editing ? (
        <Card label="Editar ficha">
          <ProductForm initial={product} submitLabel="Salvar ficha" onSubmit={save} onCancel={() => setEditing(false)} />
        </Card>
      ) : null}

      <Card label="Conversa">
        <div className="flex max-h-[52vh] flex-col gap-3 overflow-y-auto pr-1" aria-live="polite">
          {messages.length === 0 && waiting === null ? <p className={PN_NOTE}>Escolha um agente e faça a primeira pergunta sobre este produto.</p> : null}
          {messages.map((m) => (
            <div key={m.id} className={m.autor === 'dono' ? MSG_OWNER : MSG_AGENT}>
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
              <p className={PN_NOTE}>{chatAgent(agent).nome} está respondendo…</p>
            </>
          ) : null}
          <div ref={end} />
        </div>

        <form className="flex flex-col gap-2.5" onSubmit={send}>
          <div className={ACTIONS} role="group" aria-label="Agente">
            {CHAT_AGENTS.map((a) => (
              <button key={a.id} type="button" className={AGENT} aria-pressed={agent === a.id} disabled={waiting !== null} onClick={() => setAgent(a.id)} title={a.descricao}>
                {a.nome}
              </button>
            ))}
          </div>
          <span className={PN_NOTE}>{chatAgent(agent).descricao}</span>
          <textarea
            className={INPUT}
            aria-label="Sua pergunta"
            rows={3}
            maxLength={QUESTION_MAX}
            value={draft}
            readOnly={waiting !== null}
            placeholder="Escreva a sua pergunta. Enter envia; Shift+Enter quebra a linha."
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send();
              }
            }}
          />
          {error ? (
            <p className={ERROR_BOX} role="alert">
              {error}
            </p>
          ) : null}
          <div className={ACTIONS}>
            <button type="submit" className={BTN_PRIMARY} disabled={waiting !== null || !draft.trim()}>
              Enviar
            </button>
          </div>
        </form>
      </Card>
    </main>
  );
}
