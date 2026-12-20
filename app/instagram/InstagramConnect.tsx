'use client';

import { confirmDialog } from '@/components/ConfirmDialog';
import { useEffect, useState } from 'react';
import { ACTIONS, ACTION_BTN, CARD, ERROR, FIELDS, FIELD_HINT, HINT, INPUT, LABEL, NOTICE_OK, btn } from '@/app/_conta/estilos';
import ComeceAqui from '@/components/ComeceAqui';
import { apiJson, jsonRequest } from '@/lib/api-client';
import type { AccountView, InstagramEstado } from '@/lib/publishing/types';

const ESTADOS: Record<InstagramEstado, string> = {
  conectada: 'Conectada',
  perto_de_vencer: 'Perto de vencer',
  vencida: 'Vencida',
  revogada: 'Revogada'
};

// Etiqueta com o estado do token: verde por padrão, amarela perto de vencer, vermelha se a Meta recusou.
const ESTADO_TAG =
  'px-3 py-[3px] rounded-full bg-ok-wash text-ok text-[0.75rem] font-medium data-[estado=perto_de_vencer]:bg-warn-wash data-[estado=perto_de_vencer]:text-warn-text data-[estado=vencida]:bg-[color-mix(in_srgb,var(--danger)_16%,transparent)] data-[estado=vencida]:text-danger data-[estado=revogada]:bg-[color-mix(in_srgb,var(--danger)_16%,transparent)] data-[estado=revogada]:text-danger';

// Conexão da conta do Instagram. O token é colado aqui, vai direto ao servidor e nunca volta: a tela só recebe o perfil e o estado.
export default function InstagramConnect() {
  const [account, setAccount] = useState<AccountView | null>(null);
  const [loadError, setLoadError] = useState('');
  const [token, setToken] = useState('');
  const [igUserId, setIgUserId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let alive = true;
    apiJson<AccountView>('/api/instagram/account')
      .then((view) => alive && setAccount(view))
      .catch((err: unknown) => alive && setLoadError(err instanceof Error ? err.message : 'Não foi possível ler a conta.'));
    return () => {
      alive = false;
    };
  }, []);

  async function connect(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const view = await apiJson<AccountView>('/api/instagram/account', jsonRequest('PUT', { token, igUserId }));
      setAccount(view);
      setLoadError('');
      setNotice('Conta conectada.');
      // O token não fica na tela nem na memória da página depois de enviado
      setToken('');
      setIgUserId('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível conectar a conta.');
    } finally {
      setBusy(false);
    }
  }

  async function check() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const view = await apiJson<AccountView>('/api/instagram/account/verificar', jsonRequest('POST'));
      setAccount(view);
      if (view.conectada && (view.estado === 'conectada' || view.estado === 'perto_de_vencer')) setNotice('A Meta aceitou o token da conta.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível conferir a conta.');
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    if (!(await confirmDialog({ title: 'Desconectar o Instagram?', text: 'O token guardado será excluído.', confirmLabel: 'Desconectar', danger: true }))) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      setAccount(await apiJson<AccountView>('/api/instagram/account', jsonRequest('DELETE')));
      setNotice('Conta desconectada. O token foi excluído.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível desconectar a conta.');
    } finally {
      setBusy(false);
    }
  }

  const connected = account?.conectada ? account : null;

  return (
    <div className="grid items-start gap-4 max-w-[1000px] min-[1000px]:grid-cols-2 min-[1000px]:gap-6">
      <div className="col-[1/-1]">
        <ComeceAqui atual="instagram" versao={connected ? connected.estado : 'sem-conta'} />
      </div>
      {account === null && !loadError && (
        <p className={`${HINT} col-[1/-1]`} role="status">
          Carregando a conta…
        </p>
      )}
      {loadError && (
        <p role="alert" className={`${ERROR} col-[1/-1]`}>
          {loadError}
        </p>
      )}
      {notice && (
        <p className={`${NOTICE_OK} col-[1/-1]`} role="status">
          {notice}
        </p>
      )}

      {connected && (
        <section className={`${CARD} grid gap-3.5`} aria-labelledby="ig-conta">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <h2 id="ig-conta" className="font-display text-[1.5rem] font-semibold tracking-[-0.02em]">
              @{connected.username}
            </h2>
            <span className={ESTADO_TAG} data-estado={connected.estado}>
              {ESTADOS[connected.estado]}
            </span>
          </div>
          <p className={HINT}>
            {connected.motivo ? `${connected.motivo}. ` : ''}Conectada em {new Date(connected.conectadaEm).toLocaleDateString('pt-BR')}.
          </p>
          {(connected.estado === 'vencida' || connected.estado === 'revogada') && (
            <p role="alert" className={ERROR}>
              <strong>A Meta recusou o token desta conta.</strong> Nada será publicado nem medido até você gerar um token novo no painel da
              Meta e colá-lo no formulário de trocar a conta. Se já trocou o token na Meta e acha que foi engano, use &quot;Conferir agora&quot;.
            </p>
          )}
          <div className={ACTIONS}>
            <button type="button" className={btn('quiet', ACTION_BTN)} onClick={check} disabled={busy}>
              {busy ? 'Conferindo com a Meta…' : 'Conferir agora'}
            </button>
            <button type="button" className={btn('danger', ACTION_BTN)} onClick={disconnect} disabled={busy}>
              Desconectar
            </button>
          </div>
        </section>
      )}

      {account !== null && (
        <form className={`${FIELDS} ${CARD}`} onSubmit={connect} autoComplete="off">
          <h2 className="font-display text-[1.25rem] font-semibold tracking-[-0.01em]">{connected ? 'Trocar a conta' : 'Conectar a conta'}</h2>
          {error && (
            <p role="alert" className={ERROR}>
              {error}
            </p>
          )}
          <div>
            <label htmlFor="ig-id" className={LABEL}>
              ID da conta do Instagram
            </label>
            <p className={FIELD_HINT}>Só números. Fica nas Configurações da empresa, em Contas, Contas do Instagram.</p>
            <input
              id="ig-id"
              className={INPUT}
              inputMode="numeric"
              value={igUserId}
              onChange={(e) => setIgUserId(e.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="ig-token" className={LABEL}>
              Token de acesso
            </label>
            <p className={FIELD_HINT}>Gerado no painel de desenvolvedores da Meta. Ele vai direto ao servidor, cifrado, e nunca volta para esta tela.</p>
            <input
              id="ig-token"
              className={INPUT}
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={token}
              onChange={(e) => setToken(e.target.value)}
              required
            />
          </div>
          <div className={ACTIONS}>
            <button type="submit" className={btn('primary', ACTION_BTN)} disabled={busy || !token || !igUserId}>
              {busy ? 'Conferindo com a Meta…' : connected ? 'Trocar conta' : 'Conectar'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
