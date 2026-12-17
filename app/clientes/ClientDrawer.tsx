'use client';

import { useEffect, useRef, useState } from 'react';
import { apiJson, jsonRequest } from '@/lib/api-client';
import { MAX_CLIENT_NAME, PROFILE_TEXT_LIMITS, type ClientDetail, type ClientFicha } from '@/lib/clients';
import MemoryPanel from './MemoryPanel';

type Form = { nome: string; responsavel: string; email: string; telefone: string; site: string; instagram: string; notas: string; ativo: boolean };

const BLANK: Form = { nome: '', responsavel: '', email: '', telefone: '', site: '', instagram: '', notas: '', ativo: true };

const toForm = (c: ClientDetail): Form => ({
  nome: c.nome,
  responsavel: c.ficha.responsavel ?? '',
  email: c.ficha.email ?? '',
  telefone: c.ficha.telefone ?? '',
  site: c.ficha.site ?? '',
  instagram: c.ficha.instagram ?? '',
  notas: c.ficha.notas ?? '',
  ativo: c.ficha.ativo
});

type Load = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ok'; client: ClientDetail };

interface Props {
  mode: 'novo' | 'ficha';
  /** Id do cliente aberto (modo ficha). */
  id?: string;
  /** O cliente aberto é o que está em uso agora. */
  inUse?: boolean;
  onClose: () => void;
  /** Avisa que algo mudou no servidor (a lista e o seletor se atualizam). */
  onChanged: () => void;
  onWork?: (id: string) => void;
  /** As propostas de memória que esperam o dono mudaram (o cartão do cliente se atualiza). */
  onMemoryChanged?: () => void;
  /** Abre já na aba Memória. */
  startOnMemory?: boolean;
}

/** Gaveta com a ficha leve do cliente: ler, editar e salvar; ou criar um cliente novo. Nunca apaga nada. */
export default function ClientDrawer({ mode, id, inUse = false, onClose, onChanged, onWork, onMemoryChanged, startOnMemory = false }: Props) {
  const [tab, setTab] = useState<'ficha' | 'memoria'>(startOnMemory ? 'memoria' : 'ficha');
  const [load, setLoad] = useState<Load>(mode === 'novo' ? { status: 'ok', client: emptyClient() } : { status: 'loading' });
  const [form, setForm] = useState<Form>(BLANK);
  const [version, setVersion] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  // Cliente recém-criado: a gaveta passa a mostrar a ficha dele
  const [createdId, setCreatedId] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const targetId = createdId ?? id;

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    if (!targetId) return;
    let alive = true;
    apiJson<{ client: ClientDetail }>(`/api/clientes/${targetId}`, { cache: 'no-store' })
      .then(({ client }) => {
        if (!alive) return;
        setLoad({ status: 'ok', client });
        setForm(toForm(client));
      })
      .catch((err: unknown) => alive && setLoad({ status: 'error', message: err instanceof Error ? err.message : 'Não foi possível ler a ficha.' }));
    return () => {
      alive = false;
    };
  }, [targetId, version]);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setSaved(null);
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(null);
    try {
      if (!targetId) {
        const { client } = await apiJson<{ client: ClientDetail }>('/api/clientes', jsonRequest('POST', payload(form, false)));
        setCreatedId(client.id);
        setLoad({ status: 'ok', client });
        setForm(toForm(client));
        setSaved('Cliente criado. A identidade visual dele começa em branco: preencha em Identidade depois de trabalhar com ele.');
      } else {
        const { client } = await apiJson<{ client: ClientDetail }>(`/api/clientes/${targetId}`, jsonRequest('PATCH', payload(form, true)));
        setLoad({ status: 'ok', client });
        setForm(toForm(client));
        setSaved('Ficha salva.');
      }
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar.');
    } finally {
      setSaving(false);
    }
  }

  const title = !targetId ? 'Novo cliente' : load.status === 'ok' ? load.client.nome : 'Cliente';
  const head = (
    <div className="pn-drawer-head">
      <h2 className="cl-drawer-title">{title}</h2>
      <button ref={closeRef} type="button" className="pn-drawer-close" onClick={onClose} aria-label="Fechar a ficha">
        ×
      </button>
    </div>
  );

  if (load.status === 'loading') {
    return (
      <aside className="pn-drawer" role="dialog" aria-label="Ficha do cliente">
        {head}
        <p className="cl-sub" aria-busy="true">
          Carregando a ficha…
        </p>
      </aside>
    );
  }
  if (load.status === 'error') {
    return (
      <aside className="pn-drawer" role="dialog" aria-label="Ficha do cliente">
        {head}
        <div role="alert" className="cl-drawer-error">
          <p>{load.message}</p>
          <button type="button" className="btn btn-quiet" onClick={() => { setLoad({ status: 'loading' }); setVersion((v) => v + 1); }}>
            Tentar de novo
          </button>
        </div>
      </aside>
    );
  }

  const client = load.client;
  const isNew = !targetId;
  const currentInUse = createdId ? false : inUse;
  return (
    <aside className="pn-drawer" role="dialog" aria-label={isNew ? 'Novo cliente' : `Ficha: ${client.nome}`}>
      {head}
      {!isNew ? (
        <p className="cl-sub">
          {client.postsDoMes} {client.postsDoMes === 1 ? 'post' : 'posts'} no mês · {client.instagramConectado ? 'Instagram conectado' : 'Instagram não conectado'}
          {client.padrao ? ' · empresa padrão do painel' : ''}
        </p>
      ) : null}

      {!isNew ? (
        <div className="pn-tabs cl-tabs" role="tablist" aria-label="Seções da ficha">
          <button type="button" role="tab" id="cl-tab-ficha" aria-selected={tab === 'ficha'} aria-controls="cl-panel" onClick={() => setTab('ficha')}>
            Ficha
          </button>
          <button type="button" role="tab" id="cl-tab-memoria" aria-selected={tab === 'memoria'} aria-controls="cl-panel" onClick={() => setTab('memoria')}>
            Memória
          </button>
        </div>
      ) : null}

      {!isNew && tab === 'memoria' ? (
        <div id="cl-panel" role="tabpanel" aria-labelledby="cl-tab-memoria">
          <MemoryPanel inUse={currentInUse} clientName={client.nome} onWork={client.ficha.ativo && onWork ? () => onWork(client.id) : undefined} onChanged={onMemoryChanged ?? (() => undefined)} />
        </div>
      ) : (
      <form className="cl-form" id="cl-panel" onSubmit={submit} noValidate>
        <Field label="Nome do cliente" htmlFor="cl-nome">
          <input id="cl-nome" className="input" value={form.nome} maxLength={MAX_CLIENT_NAME} required onChange={(e) => set('nome', e.target.value)} />
        </Field>
        <Field label="Responsável" htmlFor="cl-resp">
          <input id="cl-resp" className="input" value={form.responsavel} maxLength={PROFILE_TEXT_LIMITS.responsavel} onChange={(e) => set('responsavel', e.target.value)} />
        </Field>
        <Field label="E-mail" htmlFor="cl-email">
          <input id="cl-email" type="email" className="input" value={form.email} maxLength={PROFILE_TEXT_LIMITS.email} onChange={(e) => set('email', e.target.value)} />
        </Field>
        <Field label="Telefone" htmlFor="cl-tel">
          <input id="cl-tel" type="tel" className="input" value={form.telefone} maxLength={PROFILE_TEXT_LIMITS.telefone} onChange={(e) => set('telefone', e.target.value)} />
        </Field>
        <Field label="Site" htmlFor="cl-site">
          <input id="cl-site" className="input" value={form.site} placeholder="https://exemplo.com.br" maxLength={PROFILE_TEXT_LIMITS.site} onChange={(e) => set('site', e.target.value)} />
        </Field>
        <Field label="Instagram" htmlFor="cl-ig" hint="Só o nome do perfil, como @perfil. A conexão da conta fica em Instagram.">
          <input id="cl-ig" className="input" value={form.instagram} placeholder="@perfil" maxLength={PROFILE_TEXT_LIMITS.instagram + 1} onChange={(e) => set('instagram', e.target.value)} />
        </Field>
        <Field label="Notas" htmlFor="cl-notas" hint="O que vale lembrar sobre este cliente.">
          <textarea id="cl-notas" className="input cl-notes" rows={5} value={form.notas} maxLength={PROFILE_TEXT_LIMITS.notas} onChange={(e) => set('notas', e.target.value)} />
        </Field>
        {!isNew && !client.padrao ? (
          <label className="cl-check">
            <input type="checkbox" checked={form.ativo} onChange={(e) => set('ativo', e.target.checked)} />
            <span>
              Cliente ativo
              <small className="cl-sub"> Inativo some do seletor, mas todos os dados dele ficam guardados.</small>
            </span>
          </label>
        ) : null}

        {error ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : null}
        {saved ? (
          <p className="confirm" role="status">
            {saved}
          </p>
        ) : null}

        <div className="cl-form-actions">
          <button type="submit" className="btn btn-primary" disabled={saving || !form.nome.trim()}>
            {saving ? 'Salvando…' : isNew ? 'Criar cliente' : 'Salvar ficha'}
          </button>
          {!isNew && !currentInUse && form.ativo && client.ficha.ativo && onWork ? (
            <button type="button" className="btn btn-quiet" onClick={() => onWork(client.id)}>
              Trabalhar com este cliente
            </button>
          ) : null}
        </div>
      </form>
      )}
    </aside>
  );
}

function Field({ label, htmlFor, hint, children }: { label: string; htmlFor: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="cl-field">
      <label htmlFor={htmlFor} className="label">
        {label}
      </label>
      {children}
      {hint ? <small className="cl-sub">{hint}</small> : null}
    </div>
  );
}

function emptyClient(): ClientDetail {
  const ficha: ClientFicha = { responsavel: null, email: null, telefone: null, site: null, instagram: null, notas: null, ativo: true };
  return { id: '', nome: '', slug: '', padrao: false, instagramConectado: false, postsDoMes: 0, ficha };
}

/** Corpo do pedido: texto vazio vira null (limpa o campo). `withAtivo` só no PATCH. */
function payload(form: Form, withAtivo: boolean): Record<string, unknown> {
  const text = (v: string) => (v.trim() === '' ? null : v);
  return {
    nome: form.nome,
    responsavel: text(form.responsavel),
    email: text(form.email),
    telefone: text(form.telefone),
    site: text(form.site),
    instagram: text(form.instagram),
    notas: text(form.notas),
    ...(withAtivo ? { ativo: form.ativo } : {})
  };
}
