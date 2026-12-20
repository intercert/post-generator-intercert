import Link from 'next/link';
import { SLOTS, entryKey, formatDay, isValidDate, type Slot } from '@/lib/calendar';
import { entryLabel, isOccupied, slotForDate, type DayTarget, type Occupancy } from '@/lib/post-day';
import { cn } from '@/lib/utils';
import { CP_CHIP, CP_DAY, CP_DAY_HEAD, CP_HINT, CP_INPUT, CP_SUGGEST } from '@/styles/criar-post';

/** "Para quando é este post?": o dia já vem com o próximo livre, e o dono pode trocar o dia e a posição. */
export default function TargetPicker({
  target,
  occupancy,
  today,
  status,
  disabled,
  onChange
}: {
  /** Null enquanto o calendário não carregou. */
  target: DayTarget | null;
  occupancy: Occupancy;
  today: string;
  status: 'loading' | 'ready' | 'error';
  disabled: boolean;
  onChange: (target: DayTarget) => void;
}) {
  const date = target?.date ?? '';
  const describe = (slot: Slot) => {
    const planned = occupancy.entries.find((e) => e.date === date && e.slot === slot);
    if (planned) return entryLabel(planned);
    return occupancy.postKeys.includes(entryKey(date, slot)) ? 'post salvo' : 'livre';
  };

  return (
    <div className={CP_DAY}>
      <div className={CP_DAY_HEAD}>
        <label htmlFor="post-date">
          <strong>Para quando é este post?</strong>
        </label>
        <Link href="/calendario">Ver o calendário</Link>
      </div>
      <input
        id="post-date"
        type="date"
        className={cn(CP_INPUT, 'mt-1')}
        value={date}
        min={today || undefined}
        disabled={disabled || status !== 'ready'}
        onChange={(e) => {
          const next = e.target.value;
          onChange({ date: next, slot: isValidDate(next) ? slotForDate(occupancy, next) : 1 });
        }}
      />
      {target && isValidDate(date) && (
        <>
          <div className={CP_SUGGEST} role="group" aria-label="Posição no dia">
            {SLOTS.map((slot) => (
              <button
                key={slot}
                type="button"
                className={CP_CHIP}
                aria-pressed={target.slot === slot}
                disabled={disabled}
                onClick={() => onChange({ date, slot })}
              >
                {slot}º post: {describe(slot)}
              </button>
            ))}
          </div>
          <p className={cn(CP_HINT, 'mt-0.5')}>
            {isOccupied(occupancy, target)
              ? 'Essa posição já está ocupada: antes de gerar, a tela pede sua confirmação para substituir.'
              : `O post fica salvo no Calendário em ${formatDay(date, true)}, pronto para publicar ou agendar.`}
          </p>
        </>
      )}
      {status === 'loading' && <p className={cn(CP_HINT, 'mt-0.5')}>Conferindo o calendário…</p>}
      {status === 'error' && (
        <p className={cn(CP_HINT, 'mt-0.5')}>Não foi possível carregar o calendário. Ao tocar em Gerar, a tela tenta de novo.</p>
      )}
    </div>
  );
}
