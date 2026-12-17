'use client';

import { useState } from 'react';
import { useAccountData } from '@/app/_conta/use-account-data';
import type { AutonomyResponse } from '@/lib/agents/autonomy-settings';
import { saveAutonomy } from './inbox-client';

/**
 * "Autonomia dos agentes": quanto o dono quer ser consultado, por agente. A regra fixa (AD-8) aparece como texto, não como
 * opção: pauta e post esperam o dono em qualquer nível. Só os agentes que já trabalham podem ser configurados.
 */
export default function AutonomyPanel() {
  const { state, reload } = useAccountData<AutonomyResponse>('/api/agentes/autonomia');
  const [saved, setSaved] = useState<AutonomyResponse | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ agent: string; text: string; error: boolean } | null>(null);

  const data = saved ?? (state.status === 'ok' ? state.data : null);

  async function change(agente: string, patch: { autonomia?: string; ativo?: boolean }) {
    setBusy(agente);
    setMessage(null);
    try {
      setSaved(await saveAutonomy({ agente, ...patch }));
      setMessage({ agent: agente, text: 'Salvo.', error: false });
    } catch (e) {
      setMessage({ agent: agente, text: e instanceof Error ? e.message : 'Não foi possível salvar.', error: true });
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="ap-autonomy pn-card" aria-labelledby="ap-autonomia-titulo">
      <div>
        <h2 id="ap-autonomia-titulo" className="ap-h2">
          Autonomia dos agentes
        </h2>
        <p className="ap-soft">Escolha quanto cada agente pode seguir sozinho. Nenhum agente aprova nem publica por você.</p>
      </div>

      {state.status === 'loading' && !data && <p className="ap-soft">Carregando…</p>}
      {state.status === 'error' && !data && (
        <div role="alert">
          <p className="ap-error">{state.message}</p>
          <button type="button" className="btn btn-quiet btn-small" onClick={reload}>
            Tentar de novo
          </button>
        </div>
      )}

      {data && (
        <>
          <p className="ap-rule" role="note">
            <strong>Regra fixa.</strong> {data.regraFixa.texto}
          </p>
          <ul className="ap-agents">
            {data.agentes.map((a) => (
              <li key={a.agente} className="ap-agent" data-disabled={!a.configuravel}>
                <div className="ap-agent-id">
                  <strong>{a.nome}</strong>
                  <span className="ap-soft">{a.papel}</span>
                  {!a.configuravel && <span className="ap-badge">Em breve</span>}
                </div>
                <label className="ap-field ap-level">
                  <span className="label">Quando me consultar</span>
                  <select
                    className="input"
                    value={a.autonomia}
                    disabled={!a.configuravel || busy === a.agente}
                    onChange={(e) => void change(a.agente, { autonomia: e.target.value })}
                  >
                    {data.niveis.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.rotulo}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="ap-check">
                  <input type="checkbox" checked={a.ativo} disabled={!a.configuravel || busy === a.agente} onChange={(e) => void change(a.agente, { ativo: e.target.checked })} />
                  <span>Trabalha sozinho quando algo acontece</span>
                </label>
                {message?.agent === a.agente && (
                  <p className={message.error ? 'ap-error' : 'ap-soft'} role={message.error ? 'alert' : 'status'}>
                    {message.text}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
