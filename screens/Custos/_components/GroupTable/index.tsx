import { formatInt } from '@/lib/format-number';
import { formatUsd } from '@/lib/ai/usage-view';
import type { GroupTableProps } from './types';

/** Células da tabela por tarefa e por provedor; a cor do texto vem de quem usa. */
const TH = 'border-b border-line px-3 py-2.5 text-right font-mono text-[0.6875rem] font-medium tracking-[0.06em] whitespace-nowrap text-muted uppercase first:pl-0 first:text-left';

const TD = 'border-b border-line px-3 py-2.5 text-right font-mono whitespace-nowrap tabular-nums first:pl-0 first:text-left first:[font-family:inherit]';

export default function GroupTable({ rows, first }: GroupTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[0.875rem]">
        <thead>
          <tr>
            <th scope="col" className={TH}>
              {first}
            </th>
            <th scope="col" className={TH}>
              Chamadas
            </th>
            <th scope="col" className={TH}>
              Falhas
            </th>
            <th scope="col" className={TH}>
              Custo
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="[&:last-child>td]:border-b-0">
              <td className={`${TD} text-ink`}>{r.label}</td>
              <td className={`${TD} text-ink`}>{formatInt(r.calls)}</td>
              <td className={`${TD} ${r.failures > 0 ? 'text-danger' : 'text-ink'}`}>{formatInt(r.failures)}</td>
              <td className={`${TD} ${r.costUsd === null ? 'text-muted italic' : 'text-ink'}`}>{formatUsd(r.costUsd)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
