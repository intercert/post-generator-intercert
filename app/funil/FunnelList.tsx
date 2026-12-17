'use client';

import type { FunnelListItem } from '@/lib/agents/funnel-types';
import { formatCreated, funnelStatus, listLine, textOrNoData } from '@/lib/agents/funnel-view';

/** Os funis da empresa, do mais novo para o mais antigo; o aberto fica marcado. */
export default function FunnelList({ funis, openId, onOpen }: { funis: FunnelListItem[]; openId: string | null; onOpen: (id: string) => void }) {
  return (
    <nav className="fn-list" aria-label="Funis desta empresa">
      <h2 className="fn-list-title">Seus funis</h2>
      <ul>
        {funis.map((f) => {
          const status = funnelStatus(f.estado);
          return (
            <li key={f.id}>
              <button type="button" className="fn-list-item" aria-current={openId === f.id ? 'true' : undefined} onClick={() => onOpen(f.id)}>
                <span className="fn-list-name">{textOrNoData(f.titulo)}</span>
                <span className="fn-list-meta">
                  {listLine(f)} · {formatCreated(f.createdAt)}
                </span>
                <span className="fn-chip" data-tone={status.tone}>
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
