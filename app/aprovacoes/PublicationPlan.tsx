'use client';

// O plano do Gerente de publicação na gaveta de Aprovações: o dono confere o horário e, se quiser, muda a data e a hora
// antes de aprovar. Aprovar (o clique dele, no rodapé da gaveta) é o que agenda, pelo fluxo existente de publicar (AD-8).
import { formatQuando, quandoFromLocalInput } from '@/lib/agents/publication-plan';
import { FORM_INPUT, FORM_LABEL, btn } from '@/styles/agencia';
import { BLOCK, BLOCK_ERROR, BLOCK_SOFT, BLOCK_TITLE, FIELD } from '@/styles/aprovacoes';

interface Props {
  /** O horário do plano, no formato do campo de data e hora (`2026-12-18T12:00`). */
  original: string;
  /** O horário que está no campo agora. */
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

/** O horário que vale ao aprovar: o do campo quando é válido e mudou, senão null (vale o do plano). */
export function editedQuando(original: string, value: string): string | null {
  return value !== original ? quandoFromLocalInput(value) : null;
}

export default function PublicationPlan({ original, value, onChange, disabled }: Props) {
  const iso = quandoFromLocalInput(value);
  const changed = value !== original;
  return (
    <section className={BLOCK} aria-label="Horário da publicação">
      <h3 className={BLOCK_TITLE}>Horário da publicação</h3>
      <label className={FIELD}>
        <span className={FORM_LABEL}>Publicar em (horário de São Paulo)</span>
        <input className={`${FORM_INPUT} max-w-[280px]`} type="datetime-local" value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} required aria-invalid={iso === null} aria-describedby="ap-plan-note" />
      </label>
      {iso === null ? (
        <p role="alert" className={BLOCK_ERROR}>
          Escolha uma data e uma hora válidas.
        </p>
      ) : (
        <p id="ap-plan-note" className={BLOCK_SOFT}>
          {changed ? `Você mudou o horário: o painel vai agendar para ${formatQuando(iso)}.` : `Ao aprovar, o painel agenda a publicação para ${formatQuando(iso)}.`} Só o clique em Aprovar agenda; antes disso nada
          é enviado ao Instagram.
        </p>
      )}
      {changed && (
        <button type="button" className={`${btn('quiet', 'sm')} self-start`} disabled={disabled} onClick={() => onChange(original)}>
          Voltar ao horário sugerido
        </button>
      )}
    </section>
  );
}
