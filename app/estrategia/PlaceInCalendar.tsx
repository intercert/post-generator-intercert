'use client';

// "Colocar no Calendário": o dono escolhe a data e o que a tela já sabe vai junto. Nada é gerado nem publicado.
import Link from 'next/link';
import { useState } from 'react';
import { FIELD_INPUT, HINT, btn } from '@/app/_agencia/ui';
import { formatDay, isValidDate, type Slot } from '@/lib/calendar';
import { slotFor, type DayDraft } from '@/lib/handoff/planning';
import { calendarStore, saveEntry, setEntryStatus } from '@/lib/use-calendar';
import { useToday } from '@/lib/use-today';

export default function PlaceInCalendar({
  draft,
  attachPost
}: {
  draft: DayDraft;
  /** Salva a arte e a legenda no dia criado; devolve a mensagem de erro, ou null. */
  attachPost?: (date: string, slot: Slot) => Promise<string | null>;
}) {
  const today = useToday();
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // O dia já criado: se só a arte falhou, tentar de novo não cria outro
  const [created, setCreated] = useState<{ date: string; slot: Slot } | null>(null);
  const [done, setDone] = useState(false);

  async function place() {
    if (!created && !isValidDate(date)) {
      setError('Escolha a data.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      let ref = created;
      if (!ref) {
        // Lê o calendário de novo para não gravar por cima de um dia ocupado
        await calendarStore.refresh();
        const calendar = calendarStore.getSnapshot();
        if (calendar.status !== 'ready') {
          setError(calendar.error ?? 'Não foi possível ler o calendário.');
          return;
        }
        const free = slotFor(calendar.data, date);
        if ('error' in free) {
          setError(free.error);
          return;
        }
        const failure = await saveEntry({ date, slot: free.slot, ...draft, status: 'pendente' });
        if (failure) {
          setError(failure);
          return;
        }
        ref = { date, slot: free.slot };
        setCreated(ref);
      }
      if (attachPost) {
        const failure = await attachPost(ref.date, ref.slot).then(
          async (message) => message ?? (await setEntryStatus(ref, 'gerado')),
          (e: unknown) => (e instanceof Error ? e.message : 'erro desconhecido.')
        );
        if (failure) {
          setError(`O dia ${formatDay(ref.date)} foi criado, mas a arte não foi salva: ${failure}`);
          return;
        }
      }
      setDone(true);
    } finally {
      setBusy(false);
    }
  }

  if (done && created) {
    return (
      <p className="flex flex-wrap items-center gap-2 m-0 text-[0.875rem]" role="status">
        Colocado em {formatDay(created.date, true)}.
        <Link className="text-accent-text underline" href={`/calendario?data=${created.date}`}>
          Abrir o Calendário
        </Link>
      </p>
    );
  }

  return (
    <div className="flex flex-col items-start gap-1.5 min-w-0">
      {!open ? (
        <button type="button" className={btn('quiet', 'sm')} onClick={() => setOpen(true)}>
          Colocar no Calendário
        </button>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {!created && (
            <label className="flex items-center gap-2 text-[0.875rem]">
              Data
              <input type="date" className={`${FIELD_INPUT} w-auto`} min={today} value={date} disabled={busy} onChange={(e) => setDate(e.target.value)} />
            </label>
          )}
          <button type="button" className={btn('primary', 'sm')} disabled={busy} onClick={() => void place()}>
            {busy ? 'Salvando…' : created ? 'Tentar salvar a arte de novo' : 'Confirmar data'}
          </button>
          {!created && (
            <button type="button" className={btn('quiet', 'sm')} disabled={busy} onClick={() => setOpen(false)}>
              Cancelar
            </button>
          )}
        </div>
      )}
      {error && (
        <p className="m-0 text-danger text-[0.875rem]" role="alert">
          {error}
        </p>
      )}
      {open && !created && <p className={HINT}>Só marca o dia: nada é gerado nem publicado.</p>}
    </div>
  );
}
