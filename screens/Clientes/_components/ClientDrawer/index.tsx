'use client';

import { useEffect, useRef, useState } from 'react';
import { BTN_PRIMARY, BTN_QUIET, CONFIRM, ERROR_BOX, INPUT, PN_DRAWER, PN_DRAWER_CLOSE, PN_DRAWER_HEAD, PN_TAB, PN_TABS } from '@/styles/painel';
import { apiJson, jsonRequest } from '@/lib/api-client';
import { MAX_CLIENT_NAME, PROFILE_TEXT_LIMITS, type ClientDetail } from '@/lib/clients';
import DrawerField from '../DrawerField';
import MemoryPanel from '../MemoryPanel';
import { BLANK, emptyClient, payload, toForm } from '../../client-form';
import type { Form } from '../../types';
import type { ClientDrawerProps } from './types';

/** Texto de apoio da ficha. */
const SUB = 'text-[0.8125rem] text-muted';

type Load = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ok'; client: ClientDetail };

/** Gaveta com a ficha leve do cliente: ler, editar e salvar; ou criar um cliente novo. Nunca apaga nada. */
export default function ClientDrawer({ mode, id, inUse = false, onClose, onChanged, onWork, onMemoryChanged, startOnMemory = false }: ClientDrawerProps) {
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
    <div className={PN_DRAWER_HEAD}>
      <h2 className="font-display text-[1.25rem] font-semibold tracking-[-0.02em] [overflow-wrap:anywhere]">{title}</h2>
      <button ref={closeRef} type="button" className={PN_DRAWER_CLOSE} onClick={onClose} aria-label="Fechar a ficha">
        ×
      </button>
    </div>
  );

  if (load.status === 'loading') {
    return (
      <aside data-drawer className={PN_DRAWER} role="dialog" aria-label="Ficha do cliente">
        {head}
        <p className={SUB} aria-busy="true">
          Carregando a ficha…
        </p>
      </aside>
    );
  }
  if (load.status === 'error') {
    return (
      <aside data-drawer className={PN_DRAWER} role="dialog" aria-label="Ficha do cliente">
        {head}
        <div role="alert" className="flex flex-col items-start gap-2">
          <p>{load.message}</p>
          <button type="button" className={BTN_QUIET} onClick={() => { setLoad({ status: 'loading' }); setVersion((v) => v + 1); }}>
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
    <aside data-drawer className={PN_DRAWER} role="dialog" aria-label={isNew ? 'Novo cliente' : `Ficha: ${client.nome}`}>
      {head}
      {!isNew ? (
        <p className={SUB}>
          {client.postsDoMes} {client.postsDoMes === 1 ? 'post' : 'posts'} no mês · {client.instagramConectado ? 'Instagram conectado' : 'Instagram não conectado'}
          {client.padrao ? ' · empresa padrão do painel' : ''}
        </p>
      ) : null}

      {!isNew ? (
        <div className={`${PN_TABS} mb-3 self-start`} role="tablist" aria-label="Seções da ficha">
          <button type="button" role="tab" className={PN_TAB} id="cl-tab-ficha" aria-selected={tab === 'ficha'} aria-controls="cl-panel" onClick={() => setTab('ficha')}>
            Ficha
          </button>
          <button type="button" role="tab" className={PN_TAB} id="cl-tab-memoria" aria-selected={tab === 'memoria'} aria-controls="cl-panel" onClick={() => setTab('memoria')}>
            Memória
          </button>
        </div>
      ) : null}

      {!isNew && tab === 'memoria' ? (
        <div id="cl-panel" role="tabpanel" aria-labelledby="cl-tab-memoria">
          <MemoryPanel inUse={currentInUse} clientName={client.nome} onWork={client.ficha.ativo && onWork ? () => onWork(client.id) : undefined} onChanged={onMemoryChanged ?? (() => undefined)} />
        </div>
      ) : (
      <form className="flex flex-col gap-3.5" id="cl-panel" onSubmit={submit} noValidate>
        <DrawerField label="Nome do cliente" htmlFor="cl-nome">
          <input id="cl-nome" className={INPUT} value={form.nome} maxLength={MAX_CLIENT_NAME} required onChange={(e) => set('nome', e.target.value)} />
        </DrawerField>
        <DrawerField label="Responsável" htmlFor="cl-resp">
          <input id="cl-resp" className={INPUT} value={form.responsavel} maxLength={PROFILE_TEXT_LIMITS.responsavel} onChange={(e) => set('responsavel', e.target.value)} />
        </DrawerField>
        <DrawerField label="E-mail" htmlFor="cl-email">
          <input id="cl-email" type="email" className={INPUT} value={form.email} maxLength={PROFILE_TEXT_LIMITS.email} onChange={(e) => set('email', e.target.value)} />
        </DrawerField>
        <DrawerField label="Telefone" htmlFor="cl-tel">
          <input id="cl-tel" type="tel" className={INPUT} value={form.telefone} maxLength={PROFILE_TEXT_LIMITS.telefone} onChange={(e) => set('telefone', e.target.value)} />
        </DrawerField>
        <DrawerField label="Site" htmlFor="cl-site">
          <input id="cl-site" className={INPUT} value={form.site} placeholder="https://exemplo.com.br" maxLength={PROFILE_TEXT_LIMITS.site} onChange={(e) => set('site', e.target.value)} />
        </DrawerField>
        <DrawerField label="Instagram" htmlFor="cl-ig" hint="Só o nome do perfil, como @perfil. A conexão da conta fica em Instagram.">
          <input id="cl-ig" className={INPUT} value={form.instagram} placeholder="@perfil" maxLength={PROFILE_TEXT_LIMITS.instagram + 1} onChange={(e) => set('instagram', e.target.value)} />
        </DrawerField>
        <DrawerField label="Notas" htmlFor="cl-notas" hint="O que vale lembrar sobre este cliente.">
          <textarea id="cl-notas" className={`${INPUT} min-h-24 resize-y`} rows={5} value={form.notas} maxLength={PROFILE_TEXT_LIMITS.notas} onChange={(e) => set('notas', e.target.value)} />
        </DrawerField>
        {!isNew && !client.padrao ? (
          <label className="flex items-start gap-2.5 min-h-11 py-1 cursor-pointer">
            <input type="checkbox" className="mt-1 size-[18px] flex-none" checked={form.ativo} onChange={(e) => set('ativo', e.target.checked)} />
            <span>
              Cliente ativo
              <small className="[display:block] text-[0.8125rem] text-muted"> Inativo some do seletor, mas todos os dados dele ficam guardados.</small>
            </span>
          </label>
        ) : null}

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

        <div className="flex flex-wrap gap-2">
          <button type="submit" className={BTN_PRIMARY} disabled={saving || !form.nome.trim()}>
            {saving ? 'Salvando…' : isNew ? 'Criar cliente' : 'Salvar ficha'}
          </button>
          {!isNew && !currentInUse && form.ativo && client.ficha.ativo && onWork ? (
            <button type="button" className={BTN_QUIET} onClick={() => onWork(client.id)}>
              Trabalhar com este cliente
            </button>
          ) : null}
        </div>
      </form>
      )}
    </aside>
  );
}
