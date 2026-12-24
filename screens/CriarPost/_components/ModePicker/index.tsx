import type { Mode } from '../../modes';
import type { ModePickerProps } from './types';

const OPTIONS: readonly { value: Mode; titulo: string; dica: string }[] = [
  { value: 'post', titulo: 'Eu faço o post', dica: 'Você escreve o tema e gera a arte com a sua identidade.' },
  { value: 'pedir', titulo: 'Pedir à equipe', dica: 'Os agentes planejam, escrevem e conferem. Você aprova.' },
  { value: 'roteiro', titulo: 'Roteiro de vídeo', dica: 'A IA escreve o vídeo cena a cena. Nada é gravado.' }
];

/** A escolha do topo: três opções em cartão, feitas de rádios nativos (setas do teclado trocam). */
export default function ModePicker({ mode, onMode }: ModePickerProps) {
  return (
    <fieldset className="m-0 p-0 border-0 min-w-0">
      <legend className="sr-only">Como você quer criar?</legend>
      <div className="grid grid-cols-3 gap-2 max-[639px]:grid-cols-1">
        {OPTIONS.map((o) => (
          <label key={o.value} className="relative min-w-0">
            <input type="radio" name="modo-criar" className="peer absolute inset-0 opacity-0 cursor-pointer" checked={mode === o.value} onChange={() => onMode(o.value)} />
            <span className="flex h-full flex-col gap-0.5 px-4 py-3 border-[1.5px] border-line rounded-(--radius-card) bg-surface peer-hover:border-line-strong peer-checked:border-accent peer-checked:bg-accent-wash peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent">
              <span className="font-display text-[1.0625rem] font-semibold">{o.titulo}</span>
              <span className="text-muted text-[0.8125rem] leading-[1.35]">{o.dica}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
