import { BTN_QUIET } from '@/styles/painel';
import ActiveMemory from '../ActiveMemory';
import MemoryIntro from '../MemoryIntro';
import type { MemoryPanelProps } from './types';

const NOTE = 'text-[0.8125rem] leading-[1.5] text-muted';

/** Aba "Memória" da ficha: o dono vê, edita, liga, desliga e remove o que a agência sabe do cliente. Nada é ativado sem ele. */
export default function MemoryPanel({ inUse, clientName, onWork, onChanged }: MemoryPanelProps) {
  if (!inUse) {
    return (
      <section className="flex flex-col gap-4" aria-label="Memória do cliente">
        <MemoryIntro />
        <p className={NOTE}>A memória de {clientName} só aparece enquanto você trabalha com este cliente.</p>
        {onWork ? (
          <button type="button" className={BTN_QUIET} onClick={onWork}>
            Trabalhar com este cliente
          </button>
        ) : null}
      </section>
    );
  }
  return <ActiveMemory onChanged={onChanged} />;
}
