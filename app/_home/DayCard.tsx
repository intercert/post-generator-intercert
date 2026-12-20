import Link from 'next/link';
import { entryTopic, formatDay, type CalendarEntry } from '@/lib/calendar';
import { cn } from '@/lib/utils';
import { CP_CHIP, CP_DAY, CP_DAY_HEAD, CP_HINT, CP_SUGGEST } from '@/styles/criar-post';

/** Faixa do dia do calendário que abriu a tela: o outro post do dia e as datas comemorativas para escolher. */
export default function DayCard({
  entry,
  otherEntry,
  topic,
  onTopic
}: {
  entry: CalendarEntry;
  otherEntry: CalendarEntry | undefined;
  topic: string;
  onTopic: (topic: string) => void;
}) {
  return (
    <div className={CP_DAY}>
      <div className={CP_DAY_HEAD}>
        <strong>Post de {formatDay(entry.date, true)}</strong>
        <Link href="/calendario">Editar no calendário</Link>
      </div>
      {otherEntry && (
        <p className={cn(CP_HINT, 'mt-0.5')}>
          Este é o {entry.slot}º dos 2 posts do dia.{' '}
          {/* Link comum: recarrega a tela para começar o outro post do zero */}
          <a href={`/?data=${otherEntry.date}&pos=${otherEntry.slot}`}>
            Abrir o {otherEntry.slot}º post: {otherEntry.ocasioes[0] ?? otherEntry.objetivo}
          </a>
        </p>
      )}
      {entry.ocasioes.length > 1 && (
        <div>
          <p className={cn(CP_HINT, 'mt-0.5')}>Este dia tem várias datas. Use todas ou escolha uma:</p>
          <div className={CP_SUGGEST} role="group" aria-label="Datas deste dia">
            <button type="button" className={CP_CHIP} aria-pressed={topic === entryTopic(entry)} onClick={() => onTopic(entryTopic(entry))}>
              Todas
            </button>
            {entry.ocasioes.map((o) => (
              <button key={o} type="button" className={CP_CHIP} aria-pressed={topic === o} onClick={() => onTopic(o)}>
                {o}
              </button>
            ))}
          </div>
        </div>
      )}
      {entry.detalhes && <p className={cn(CP_HINT, 'mt-0.5')}>Detalhes enviados à IA: {entry.detalhes}</p>}
    </div>
  );
}
