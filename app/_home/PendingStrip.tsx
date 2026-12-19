import { MONTH_NAMES, STATUS_LABELS, entryKey, formatDay, parseISO, type CalendarEntry, type EntryStatus } from '@/lib/calendar';
import { cn } from '@/lib/utils';
import { BTN_PRIMARY_SM, BTN_QUIET_SM } from '@/components/styles';

const ITEM =
  'flex items-center gap-3 px-3.5 py-3 border-[1.5px] border-line rounded-(--radius-card) bg-surface group/item data-[when=today]:border-accent data-[when=today]:bg-accent-wash data-[when=late]:border-[color-mix(in_srgb,var(--danger)_45%,var(--line))] [@media(max-width:519px)]:nth-[n+3]:hidden';
// O dia fica sobre o fundo do cartão; no cartão de hoje o fundo muda.
const DATE =
  'flex flex-none flex-col items-center w-12 py-1.5 rounded-[10px] bg-canvas leading-[1.05] group-data-[when=today]/item:bg-surface';
const BADGE = 'px-2.5 py-0.5 rounded-full text-[0.75rem] font-bold';
const STATUS_BADGE: Record<EntryStatus, string> = {
  pendente: 'bg-accent-wash text-accent-text',
  gerado: 'bg-warn-wash text-warn-text',
  agendado: 'bg-sched-wash text-sched-text',
  postado: 'bg-ok-wash text-ok'
};

/** Faixa "Para postar": os posts do calendário que ainda pedem ação. */
export default function PendingStrip({ pending, today }: { pending: CalendarEntry[]; today: string }) {
  return (
    <section className="mb-8" aria-labelledby="today-title">
      <h2 id="today-title" className="mb-2.5 text-[1.0625rem] font-bold">
        Para postar
      </h2>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(290px,1fr))] gap-2.5">
        {pending.map((e) => {
          const p = parseISO(e.date)!;
          const late = e.date < today;
          const label = e.ocasioes[0] ?? e.objetivo;
          return (
            <li key={entryKey(e.date, e.slot)} className={ITEM} data-when={e.date === today ? 'today' : late ? 'late' : 'soon'}>
              <div className={DATE} aria-hidden="true">
                <strong className="text-[1.25rem] font-extrabold">{p.day}</strong>
                <span className="text-[0.75rem] font-[650] text-accent-text">{MONTH_NAMES[p.month].slice(0, 3)}</span>
              </div>
              <div className="grid flex-1 gap-1 min-w-0">
                <strong title={label} className="line-clamp-2 font-bold leading-[1.25]">{label}</strong>
                <span className="flex flex-wrap gap-1.5">
                  <span className={cn(BADGE, STATUS_BADGE[e.status])} data-status={e.status}>
                    {STATUS_LABELS[e.status]}
                  </span>
                  {e.date === today && <span className={cn(BADGE, 'bg-pop text-on-pop')}>Hoje</span>}
                  {late && <span className={cn(BADGE, 'bg-danger-wash text-danger')}>Atrasado</span>}
                  <span className="sr-only">, {formatDay(e.date)}</span>
                </span>
              </div>
              {/* Link comum: recarrega a tela para começar este post do zero */}
              <a
                className={e.status === 'pendente' ? BTN_PRIMARY_SM : BTN_QUIET_SM}
                href={`/?data=${e.date}&pos=${e.slot}${e.status === 'pendente' ? '&auto=1' : ''}`}
              >
                {e.status === 'pendente' ? 'Gerar post' : 'Ver post'}
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
