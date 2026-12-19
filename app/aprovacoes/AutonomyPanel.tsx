'use client';

import { useState } from 'react';
import { useAccountData } from '@/app/_conta/use-account-data';
import type { AutonomyResponse } from '@/lib/agents/autonomy-settings';
import { FORM_INPUT, FORM_LABEL, btn } from '@/app/_agencia/ui';
import { saveAutonomy } from './inbox-client';
import { ERROR, FIELD, PN_CARD, SOFT } from './ui';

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
    <section className={`${PN_CARD} gap-4`} aria-labelledby="ap-autonomia-titulo">
      <div>
        <h2 id="ap-autonomia-titulo" className="mb-1 font-display text-[1.25rem] font-semibold">
          Autonomia dos agentes
        </h2>
        <p className={SOFT}>Escolha quanto cada agente pode seguir sozinho. Nenhum agente aprova nem publica por você.</p>
      </div>

      {state.status === 'loading' && !data && <p className={SOFT}>Carregando…</p>}
      {state.status === 'error' && !data && (
        <div role="alert">
          <p className={ERROR}>{state.message}</p>
          <button type="button" className={btn('quiet', 'sm')} onClick={reload}>
            Tentar de novo
          </button>
        </div>
      )}

      {data && (
        <>
          <p className="px-4 py-3 border border-line border-l-4 border-l-accent rounded-(--radius-control) bg-surface-high text-[0.9375rem]" role="note">
            <strong>Regra fixa.</strong> {data.regraFixa.texto}
          </p>
          <ul className="grid gap-3 m-0 p-0 list-none min-[900px]:grid-cols-[1fr_1fr]">
            {data.agentes.map((a) => (
              <li key={a.agente} className="flex flex-col gap-3 p-4 border border-line rounded-(--radius-control) data-[disabled=true]:opacity-55" data-disabled={!a.configuravel}>
                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                  <strong>{a.nome}</strong>
                  <span className={SOFT}>{a.papel}</span>
                  {!a.configuravel && <span className="px-2 py-0.5 border border-line rounded-full text-[0.6875rem]">Em breve</span>}
                </div>
                <label className={FIELD}>
                  <span className={FORM_LABEL}>Quando me consultar</span>
                  <select
                    className={FORM_INPUT}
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
                <label className="flex items-center gap-2 text-[0.875rem]">
                  <input className="size-[18px] accent-accent" type="checkbox" checked={a.ativo} disabled={!a.configuravel || busy === a.agente} onChange={(e) => void change(a.agente, { ativo: e.target.checked })} />
                  <span>Trabalha sozinho quando algo acontece</span>
                </label>
                {message?.agent === a.agente && (
                  <p className={message.error ? ERROR : SOFT} role={message.error ? 'alert' : 'status'}>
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
