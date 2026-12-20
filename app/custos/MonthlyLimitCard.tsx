'use client';

import { useUsdRate } from '@/hooks/use-rate';
import { useState, type FormEvent } from 'react';
import { useAccountData } from '@/hooks/use-account-data';
import { BTN_PRIMARY_SM, CONFIRM, ERROR_BOX, INPUT, LABEL, PN_CARD_HEAD, PN_NOTE } from '@/styles/painel';
import Card from '@/components/ui/Card';
import Eyebrow from '@/components/ui/Eyebrow';
import type { MonthlyStatus } from '@/lib/ai/budget';
import { formatUsd } from '@/lib/ai/usage-view';
import { apiJson, jsonRequest } from '@/lib/api-client';
import { formatPercent } from '@/lib/format-number';

// Teto mensal de gasto com IA da empresa: situação do mês, aviso quando perto ou acima e o formulário do limite.

const URL_TETO = '/api/ia/teto';

export default function MonthlyLimitCard() {
  const { state, reload } = useAccountData<MonthlyStatus>(URL_TETO);
  if (state.status === 'loading') return null;
  if (state.status === 'error') {
    return (
      <div className={ERROR_BOX} role="alert">
        Não foi possível ler o limite mensal: {state.message}{' '}
        <button type="button" className="cursor-pointer bg-transparent p-0 underline" onClick={reload}>
          Tentar de novo
        </button>
      </div>
    );
  }
  return <LimitForm initial={state.data} />;
}

const asField = (value: number | null): string => (value === null ? '' : String(value).replace('.', ','));

function LimitForm({ initial }: { initial: MonthlyStatus }) {
  const [status, setStatus] = useState(initial);
  const rate = useUsdRate();
  const [limit, setLimit] = useState(asField(initial.limitUsd));
  const [pct, setPct] = useState(String(initial.alertPct));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const next = await apiJson<MonthlyStatus>(URL_TETO, jsonRequest('PUT', { limitUsd: limit.trim() || null, alertPct: pct }));
      setStatus(next);
      setLimit(asField(next.limitUsd));
      setPct(String(next.alertPct));
      setMessage({ ok: true, text: next.limitUsd === null ? 'Salvo: sem limite mensal.' : 'Limite salvo.' });
    } catch (error) {
      setMessage({ ok: false, text: error instanceof Error ? error.message : 'Não foi possível salvar o limite.' });
    } finally {
      setSaving(false);
    }
  }

  const used = `${formatUsd(status.spentUsd)} de ${formatUsd(status.limitUsd)} (${formatPercent(Math.round((status.pct ?? 0) * 10) / 10)})`;
  return (
    <>
      {status.level === 'atingido' ? (
        <div className={ERROR_BOX} role="alert">
          Limite mensal atingido: {used}. Novas chamadas de IA desta empresa estão bloqueadas até o próximo mês ou até o limite aumentar.
        </div>
      ) : status.level === 'perto' ? (
        <div className="rounded-[4px] border-l-4 border-l-warn bg-warn-wash px-3.5 py-3 font-semibold text-warn-text" role="status">
          Perto do limite mensal: {used}.
        </div>
      ) : null}
      <Card label="Limite mensal de gasto com IA">
        <div className={PN_CARD_HEAD}>
          <Eyebrow>Limite mensal desta empresa</Eyebrow>
          <span className={PN_NOTE}>
            {status.limitUsd === null ? `Sem limite. Gasto estimado neste mês: ${formatUsd(status.spentUsd)}.` : `Neste mês: ${used}.`}
          </span>
        </div>
        <form className="flex flex-wrap items-end gap-3" onSubmit={save} noValidate>
          <label className="flex flex-col gap-1.5">
            <span className={LABEL}>Limite em US$ por mês</span>
            <input className={INPUT} inputMode="decimal" placeholder="Sem limite" value={limit} onChange={(e) => setLimit(e.target.value)} />
            {rate && Number(limit.replace(',', '.')) > 0 && <span className={PN_NOTE}>Cerca de {formatUsd(Number(limit.replace(',', '.')))} por mês</span>}
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={LABEL}>Avisar a partir de (%)</span>
            <input className={INPUT} type="number" min={1} max={100} step={1} value={pct} onChange={(e) => setPct(e.target.value)} />
          </label>
          <button type="submit" className={BTN_PRIMARY_SM} disabled={saving}>
            {saving ? 'Salvando...' : 'Salvar limite'}
          </button>
        </form>
        {message && (
          <p className={message.ok ? CONFIRM : ERROR_BOX} role={message.ok ? 'status' : 'alert'}>
            {message.text}
          </p>
        )}
        <p className={PN_NOTE}>
          O custo é uma estimativa pela tabela de preços do painel, não a fatura dos provedores. Deixe o campo vazio para não limitar. O mês segue o horário de São
          Paulo; o que já estava em andamento termina, então o gasto pode passar um pouco do limite.
        </p>
      </Card>
    </>
  );
}
