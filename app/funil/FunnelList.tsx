'use client';

import type { FunnelListItem } from '@/lib/agents/funnel-types';
import { formatCreated, funnelStatus, listLine, textOrNoData } from '@/lib/agents/funnel-view';
import { CHIP, CHIP_TONE } from './ui';

/** Os funis da empresa, do mais novo para o mais antigo; o aberto fica marcado. */
export default function FunnelList({ funis, openId, onOpen }: { funis: FunnelListItem[]; openId: string | null; onOpen: (id: string) => void }) {
  return (
    <nav className="flex flex-col gap-2.5" aria-label="Funis desta empresa">
      <h2 className="font-display text-[1.0625rem] font-semibold">Seus funis</h2>
      <ul className="flex flex-col gap-2 m-0 p-0 list-none">
        {funis.map((f) => {
          const status = funnelStatus(f.estado);
          return (
            <li key={f.id}>
              <button type="button" className="flex flex-col items-start gap-1.5 w-full px-3.5 py-3 border border-line rounded-(--radius-control) bg-surface text-ink text-left cursor-pointer transition-[border-color,background-color] duration-160 ease-[ease-out] hover:border-line-strong aria-[current=true]:border-accent aria-[current=true]:bg-accent-wash focus-visible:outline-2! focus-visible:outline-accent!" aria-current={openId === f.id ? 'true' : undefined} onClick={() => onOpen(f.id)}>
                <span className="text-[0.9375rem] font-semibold leading-[1.3] [overflow-wrap:anywhere]">{textOrNoData(f.titulo)}</span>
                <span className="text-muted text-[0.75rem]">
                  {listLine(f)} · {formatCreated(f.createdAt)}
                </span>
                <span className={`${CHIP} ${CHIP_TONE[status.tone]}`}>
                  {status.label}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
