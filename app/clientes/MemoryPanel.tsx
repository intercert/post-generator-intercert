'use client';

import { useCallback, useEffect, useState } from 'react';
import { BTN_PRIMARY, BTN_QUIET, BTN_QUIET_DANGER, CONFIRM, ERROR_BOX, INPUT, LABEL } from '@/app/_painel/estilos';
import { apiJson, jsonRequest } from '@/lib/api-client';
import { MEMORY_TYPES, MEMORY_TYPE_LABEL, TEXT_MAX, TEXT_MIN, type MemoryItemView, type MemoryOverview, type MemoryType } from '@/lib/agents/memory';

type Load = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ok'; data: MemoryOverview };

const BASE = '/api/agentes/memoria';

/** Texto de apoio da aba. */
const SUB = 'text-[0.8125rem] text-muted';
const NOTE = 'text-[0.8125rem] leading-[1.5] text-muted';
const BLOCK = 'flex flex-col gap-2';
const TITLE = 'font-display text-[1rem] font-semibold tracking-[-0.01em]';
const ACTIONS = 'flex flex-wrap gap-2';
const ORIGIN = 'mt-0.5 [display:block] text-[0.8125rem] text-muted';
const ITEM = 'flex flex-col gap-2 rounded-[10px] border border-line bg-surface px-3 py-2.5';
const FORM = 'flex flex-col gap-1.5';

interface Props {
  /** O cliente aberto é o que está em uso: a memória que a rota lê é a do cliente ativo. */
  inUse: boolean;
  clientName: string;
  /** Troca para este cliente (a memória de um cliente só se vê e se edita enquanto se trabalha com ele). */
  onWork?: () => void;
  /** Avisa que as propostas mudaram (o número no cartão do cliente se atualiza). */
  onChanged: () => void;
}

/** Aba "Memória" da ficha: o dono vê, edita, liga, desliga e remove o que a agência sabe do cliente. Nada é ativado sem ele. */
export default function MemoryPanel({ inUse, clientName, onWork, onChanged }: Props) {
  if (!inUse) {
    return (
      <section className="flex flex-col gap-4" aria-label="Memória do cliente">
        <Intro />
        <p className={NOTE}>A memória de {clientName} só aparece enquanto você trabalha com este cliente.</p>
        {onWork ? (
          <button type="button" className={BTN_QUIET} onClick={onWork}>
            Trabalhar com este cliente
          </button>
        ) : null}
      </section>
    );
  }
  return <ActiveMemory onChanged={onChanged} />;
}

function Intro() {
  return (
    <p className={NOTE}>
      A memória é o que a agência sabe deste cliente: preferências, o que evitar, fatos e o tom. Os agentes que escrevem a leem antes de trabalhar. Você controla tudo: nada entra sem a sua
      aprovação, e você pode editar, desligar ou remover qualquer item.
    </p>
  );
}

function ActiveMemory({ onChanged }: { onChanged: () => void }) {
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [editType, setEditType] = useState<MemoryType>('preferencia');
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const [newType, setNewType] = useState<MemoryType>('preferencia');
  const [newText, setNewText] = useState('');

  useEffect(() => {
    let alive = true;
    apiJson<MemoryOverview>(BASE, { cache: 'no-store' })
      .then((data) => alive && setLoad({ status: 'ok', data }))
      .catch((err: unknown) => alive && setLoad({ status: 'error', message: err instanceof Error ? err.message : 'Não foi possível ler a memória.' }));
    return () => {
      alive = false;
    };
  }, [version]);

  const refresh = useCallback(() => {
    setVersion((v) => v + 1);
    onChanged();
  }, [onChanged]);

  /** Roda uma ação, mostra o erro ou o aviso de salvo e recarrega a lista. */
  async function run(key: string, done: string, action: () => Promise<unknown>): Promise<boolean> {
    setBusy(key);
    setError(null);
    setSaved(null);
    try {
      await action();
      setSaved(done);
      refresh();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar.');
      return false;
    } finally {
      setBusy(null);
    }
  }

  const patch = (id: string, body: Record<string, unknown>) => apiJson(`${BASE}/${encodeURIComponent(id)}`, jsonRequest('PATCH', body));

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (await run('novo', 'Item guardado na memória.', () => apiJson(BASE, jsonRequest('POST', { tipo: newType, texto: newText })))) setNewText('');
  }

  function startEdit(item: MemoryItemView) {
    setEditing(item.id);
    setEditText(item.texto);
    setEditType(item.tipo);
    setConfirmRemove(null);
    setSaved(null);
    setError(null);
  }

  async function saveEdit(item: MemoryItemView) {
    if (await run(item.id, 'Item salvo.', () => patch(item.id, { texto: editText, tipo: editType }))) setEditing(null);
  }

  const remove = (item: MemoryItemView, done: string) =>
    run(item.id, done, () => apiJson(`${BASE}/${encodeURIComponent(item.id)}/remover`, jsonRequest('POST'))).then(() => setConfirmRemove(null));

  const feedback = (
    <>
      {error ? (
        <p className={ERROR_BOX} role="alert">
          {error}
        </p>
      ) : null}
      {saved ? (
        <p className={CONFIRM} role="status">
          {saved}
        </p>
      ) : null}
    </>
  );

  if (load.status === 'loading') {
    return (
      <section className="flex flex-col gap-4" aria-label="Memória do cliente" aria-busy="true">
        <Intro />
        <p className={SUB}>Carregando a memória…</p>
      </section>
    );
  }
  if (load.status === 'error') {
    return (
      <section className="flex flex-col gap-4" aria-label="Memória do cliente">
        <Intro />
        <div role="alert" className="flex flex-col items-start gap-2">
          <p>{load.message}</p>
          <button type="button" className={BTN_QUIET} onClick={() => { setLoad({ status: 'loading' }); setVersion((v) => v + 1); }}>
            Tentar de novo
          </button>
        </div>
      </section>
    );
  }

  const { guardadas, propostas } = load.data;
  const empty = guardadas.length === 0 && propostas.length === 0;

  return (
    <section className="flex flex-col gap-4" aria-label="Memória do cliente">
      <Intro />
      {feedback}

      {propostas.length > 0 ? (
        <div className={`${BLOCK} rounded-xl border border-accent-text p-3`} aria-label="A agência sugere guardar">
          <h3 className={TITLE}>A agência sugere guardar</h3>
          <p className={NOTE}>Sugestões que a agência tirou das suas recusas. Elas só passam a valer se você guardar.</p>
          <ul className="flex flex-col gap-2">
            {propostas.map((item) => (
              <li key={item.id} className={ITEM}>
                <div className="text-[0.9375rem] [overflow-wrap:anywhere]">
                  <span className="text-[0.75rem] font-semibold text-accent-text">{item.tipoRotulo}</span> {item.texto}
                  <small className={ORIGIN}>{item.origemRotulo}</small>
                </div>
                <div className={ACTIONS}>
                  <button type="button" className={BTN_PRIMARY} disabled={busy === item.id} onClick={() => void run(item.id, 'Sugestão guardada.', () => patch(item.id, { guardar: true }))}>
                    Guardar
                  </button>
                  <button type="button" className={BTN_QUIET} disabled={busy === item.id} onClick={() => void remove(item, 'Sugestão descartada.')}>
                    Descartar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {empty ? <p className="rounded-xl border border-dashed border-line p-4 text-center text-muted">Ainda não aprendi nada sobre este cliente.</p> : null}

      {MEMORY_TYPES.map((tipo) => {
        const items = guardadas.filter((i) => i.tipo === tipo);
        if (items.length === 0) return null;
        return (
          <div key={tipo} className={BLOCK}>
            <h3 className={TITLE}>{MEMORY_TYPE_LABEL[tipo]}</h3>
            <ul className="flex flex-col gap-2">
              {items.map((item) => (
                <li key={item.id} className={`${ITEM}${item.ativo ? '' : ' border-dashed opacity-65'}`}>
                  {editing === item.id ? (
                    <form className={FORM} onSubmit={(e) => { e.preventDefault(); void saveEdit(item); }}>
                      <label className={LABEL} htmlFor={`mem-t-${item.id}`}>
                        Tipo
                      </label>
                      <select id={`mem-t-${item.id}`} className={INPUT} value={editType} onChange={(e) => setEditType(e.target.value as MemoryType)}>
                        {MEMORY_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {MEMORY_TYPE_LABEL[t]}
                          </option>
                        ))}
                      </select>
                      <label className={LABEL} htmlFor={`mem-x-${item.id}`}>
                        Texto
                      </label>
                      <input id={`mem-x-${item.id}`} className={INPUT} value={editText} maxLength={TEXT_MAX} onChange={(e) => setEditText(e.target.value)} />
                      <div className={ACTIONS}>
                        <button type="submit" className={BTN_PRIMARY} disabled={busy === item.id || editText.trim().length < TEXT_MIN}>
                          {busy === item.id ? 'Salvando…' : 'Salvar'}
                        </button>
                        <button type="button" className={BTN_QUIET} onClick={() => setEditing(null)}>
                          Cancelar
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <div className="text-[0.9375rem] [overflow-wrap:anywhere]">
                        {item.texto}
                        <small className={ORIGIN}>
                          {item.ativo ? item.origemRotulo : `Desligado, os agentes não leem · ${item.origemRotulo}`}
                        </small>
                      </div>
                      <div className={ACTIONS}>
                        <button type="button" className={BTN_QUIET} disabled={busy === item.id} onClick={() => startEdit(item)}>
                          Editar
                        </button>
                        <button
                          type="button"
                          className={BTN_QUIET}
                          disabled={busy === item.id}
                          onClick={() => void run(item.id, item.ativo ? 'Item desligado.' : 'Item ligado.', () => patch(item.id, { ativo: !item.ativo }))}
                        >
                          {item.ativo ? 'Desligar' : 'Ligar'}
                        </button>
                        {confirmRemove === item.id ? (
                          <>
                            <button type="button" className={BTN_QUIET_DANGER} disabled={busy === item.id} onClick={() => void remove(item, 'Item removido da memória.')}>
                              Remover mesmo
                            </button>
                            <button type="button" className={BTN_QUIET} onClick={() => setConfirmRemove(null)}>
                              Não
                            </button>
                          </>
                        ) : (
                          <button type="button" className={BTN_QUIET} disabled={busy === item.id} onClick={() => setConfirmRemove(item.id)}>
                            Remover
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </div>
        );
      })}

      <form className={`${FORM} border-t border-line pt-3`} onSubmit={(e) => void add(e)} noValidate>
        <h3 className={TITLE}>Adicionar</h3>
        <label className={LABEL} htmlFor="mem-new-type">
          Tipo
        </label>
        <select id="mem-new-type" className={INPUT} value={newType} onChange={(e) => setNewType(e.target.value as MemoryType)}>
          {MEMORY_TYPES.map((t) => (
            <option key={t} value={t}>
              {MEMORY_TYPE_LABEL[t]}
            </option>
          ))}
        </select>
        <label className={LABEL} htmlFor="mem-new-text">
          O que a agência deve lembrar
        </label>
        <input id="mem-new-text" className={INPUT} value={newText} maxLength={TEXT_MAX} placeholder="Ex.: não usar gírias nem emojis" onChange={(e) => setNewText(e.target.value)} />
        <small className={SUB}>De {TEXT_MIN} a {TEXT_MAX} caracteres, em uma linha.</small>
        <div className={ACTIONS}>
          <button type="submit" className={BTN_PRIMARY} disabled={busy === 'novo' || newText.trim().length < TEXT_MIN}>
            {busy === 'novo' ? 'Guardando…' : 'Adicionar'}
          </button>
        </div>
      </form>
    </section>
  );
}
