'use client';

import { useEffect, useState } from 'react';
import { apiJson, jsonRequest } from '@/lib/api-client';
import type { AccountView, InstagramEstado } from '@/lib/publishing/types';

const ESTADOS: Record<InstagramEstado, string> = {
  conectada: 'Conectada',
  perto_de_vencer: 'Perto de vencer',
  vencida: 'Vencida',
  revogada: 'Revogada'
};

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
    if (!window.confirm('Desconectar o Instagram? O token guardado será apagado.')) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      setAccount(await apiJson<AccountView>('/api/instagram/account', jsonRequest('DELETE')));
      setNotice('Conta desconectada. O token foi apagado.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível desconectar a conta.');
    } finally {
      setBusy(false);
    }
  }

  const connected = account?.conectada ? account : null;

  return (
    <div className="ig-layout">
      {account === null && !loadError && (
        <p className="hint" role="status">
          Carregando a conta…
        </p>
      )}
      {loadError && (
        <p role="alert" className="error">
          {loadError}
        </p>
      )}
      {notice && (
        <p className="notice-ok" role="status">
          {notice}
        </p>
      )}

      {connected && (
        <section className="card ig-account" aria-labelledby="ig-conta">
          <div className="ig-account-head">
            <h2 id="ig-conta">@{connected.username}</h2>
            <span className="ig-state" data-estado={connected.estado}>
              {ESTADOS[connected.estado]}
            </span>
          </div>
          <p className="hint">
            {connected.motivo ? `${connected.motivo}. ` : ''}Conectada em {new Date(connected.conectadaEm).toLocaleDateString('pt-BR')}.
          </p>
          {(connected.estado === 'vencida' || connected.estado === 'revogada') && (
            <p role="alert" className="error">
              <strong>A Meta recusou o token desta conta.</strong> Nada será publicado nem medido até você gerar um token novo no painel da
              Meta e colá-lo no formulário de trocar a conta. Se já trocou o token na Meta e acha que foi engano, use &quot;Conferir agora&quot;.
            </p>
          )}
          <div className="actions">
            <button type="button" className="btn btn-quiet" onClick={check} disabled={busy}>
              {busy ? 'Conferindo com a Meta…' : 'Conferir agora'}
            </button>
            <button type="button" className="btn btn-quiet btn-danger" onClick={disconnect} disabled={busy}>
              Desconectar
            </button>
          </div>
        </section>
      )}

      {account !== null && (
        <form className="fields card ig-form" onSubmit={connect} autoComplete="off">
          <h2>{connected ? 'Trocar a conta' : 'Conectar a conta'}</h2>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <div className="field">
            <label htmlFor="ig-id" className="label">
              ID da conta do Instagram
            </label>
            <p className="hint field-hint">Só números. Fica nas Configurações da empresa, em Contas, Contas do Instagram.</p>
            <input
              id="ig-id"
              className="input"
              inputMode="numeric"
              value={igUserId}
              onChange={(e) => setIgUserId(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="ig-token" className="label">
              Token de acesso
            </label>
            <p className="hint field-hint">Gerado no painel de desenvolvedores da Meta. Ele vai direto ao servidor, cifrado, e nunca volta para esta tela.</p>
            <input
              id="ig-token"
              className="input"
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={token}
              onChange={(e) => setToken(e.target.value)}
              required
            />
          </div>
          <div className="actions">
            <button type="submit" className="btn btn-primary" disabled={busy || !token || !igUserId}>
              {busy ? 'Conferindo com a Meta…' : connected ? 'Trocar conta' : 'Conectar'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
