'use client';

import { useState } from 'react';
import { NOTE, btn } from '@/app/_conta/estilos';
import { errorFrom, readKeepAliveJson } from '@/lib/api-client';

interface Summary {
  contas: number;
  puladas: number;
  falhas: number;
  gravadas: number;
}

/** O que a coleta fez, em português, para o dono. */
export function summaryText(conta: Summary, publico: Summary): string {
  if (conta.puladas > 0) return 'Nada foi coletado: conecte o Instagram, ou reconecte se o token foi recusado (menu Instagram).';
  if (conta.falhas > 0 || publico.falhas > 0) return 'A coleta parou por um erro na Meta. Confira a conexão e tente de novo em instantes.';
  if (conta.gravadas === 0 && publico.gravadas === 0) return 'Os números já estão em dia.';
  return 'Números atualizados.';
}

/** "Última coleta" e o botão que coleta a conta na hora (E09-REQ-16). */
export default function CollectBar({ coletadoEm, onDone }: { coletadoEm: string | null; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function collect() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch('/api/conta/atualizar', { method: 'POST' });
      if (!res.ok) throw new Error(await errorFrom(res, 'Não foi possível atualizar agora.'));
      const body = await readKeepAliveJson<{ conta: Summary; publico: Summary }>(res, 'Não foi possível atualizar agora.');
      setMessage(summaryText(body.conta, body.publico));
      onDone();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível atualizar agora.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`${NOTE} flex flex-wrap items-center gap-3`}>
      <span>{coletadoEm ? `Última coleta: ${new Date(coletadoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : 'Ainda não houve coleta.'}</span>
      <button type="button" className={btn('quiet')} onClick={collect} disabled={busy}>
        {busy ? 'Coletando…' : 'Atualizar agora'}
      </button>
      {message && <span role="status">{message}</span>}
    </div>
  );
}
