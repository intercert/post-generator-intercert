import { MONTH_NAMES, STATUS_LABELS, entryKey, formatDay, parseISO, type CalendarEntry } from '@/lib/calendar';

/** Faixa "Para postar": os posts do calendário que ainda pedem ação. */
export default function PendingStrip({ pending, today }: { pending: CalendarEntry[]; today: string }) {
  return (
    <section className="today-strip" aria-labelledby="today-title">
      <h2 id="today-title" className="today-title">
        Para postar
      </h2>
      <ul className="today-list">
        {pending.map((e) => {
          const p = parseISO(e.date)!;
          const late = e.date < today;
          const label = e.ocasioes[0] ?? e.objetivo;
          return (
            <li key={entryKey(e.date, e.slot)} className="today-item" data-when={e.date === today ? 'today' : late ? 'late' : 'soon'}>
              <div className="today-date" aria-hidden="true">
                <strong>{p.day}</strong>
                <span>{MONTH_NAMES[p.month].slice(0, 3)}</span>
              </div>
              <div className="today-body">
                <strong title={label}>{label}</strong>
                <span className="today-meta">
                  <span className="badge" data-status={e.status}>
                    {STATUS_LABELS[e.status]}
                  </span>
                  {e.date === today && <span className="badge badge-today">Hoje</span>}
                  {late && <span className="badge badge-late">Atrasado</span>}
                  <span className="sr-only">, {formatDay(e.date)}</span>
                </span>
              </div>
              {/* Link comum: recarrega a tela para começar este post do zero */}
              <a
                className={`btn btn-small ${e.status === 'pendente' ? 'btn-primary' : 'btn-quiet'}`}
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
