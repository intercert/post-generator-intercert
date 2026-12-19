'use client';

// PROVISÓRIO: substituto mínimo para compilar. O desenho do funil é de outro agente; vale a versão dele no merge.
import type { StrategyView } from '@/lib/strategy/types';

export default function StrategyFunnel({ estrategia, selected, onSelect }: { estrategia: StrategyView; selected: number | null; onSelect: (indice: number) => void }) {
  return (
    <ol className="flex flex-col gap-2 m-0 p-0 list-none">
      {estrategia.camadas.map((camada, i) => (
        <li key={i}>
          <button type="button" aria-pressed={selected === i} className="w-full px-4 py-3 border border-line rounded-(--radius-control) bg-surface-high text-ink cursor-pointer aria-pressed:border-accent aria-pressed:bg-accent-wash" onClick={() => onSelect(i)}>
            {camada.nome}
          </button>
        </li>
      ))}
    </ol>
  );
}
