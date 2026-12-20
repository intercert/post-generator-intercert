import { useState } from 'react';
import { OCCASIONS } from '@/lib/generate/screen-constants';
import { cn } from '@/lib/utils';
import { CP_CHIP, CP_FIELD, CP_INPUT, CP_LABEL, CP_SUGGEST, CP_SUGGEST_LABEL, CP_TEXTAREA } from '@/styles/criar-post';

/** O tema do post (campo grande, com as datas comemorativas como sugestões discretas logo abaixo). */
export default function TopicBlock({
  topic,
  fromCalendar,
  hasError,
  onTopic,
  onSubmit
}: {
  topic: string;
  /** true quando o tema veio de um dia do calendário; aí as sugestões de datas não aparecem. */
  fromCalendar: boolean;
  /** Liga o campo à mensagem de erro do formulário. */
  hasError: boolean;
  onTopic: (topic: string) => void;
  /** Ctrl ou ⌘ + Enter gera o post sem sair do campo. */
  onSubmit: () => void;
}) {
  const [allDates, setAllDates] = useState(false);
  return (
    <div className={CP_FIELD}>
      <label className={CP_LABEL} htmlFor="topic">
        Tema
      </label>
      <textarea
        id="topic"
        className={cn(CP_INPUT, CP_TEXTAREA)}
        rows={4}
        value={topic}
        maxLength={500}
        onChange={(e) => onTopic(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            onSubmit();
          }
        }}
        placeholder="Ex.: Dia da Mulher, ou uma campanha com o que a IA precisa saber"
        aria-describedby={hasError ? 'form-error' : undefined}
      />
      {!fromCalendar && (
        <div className={CP_SUGGEST} role="group" aria-label="Sugestões de datas comemorativas">
          <span className={CP_SUGGEST_LABEL}>Sugestões</span>
          {OCCASIONS.map((name, i) => (
            <button
              key={name}
              type="button"
              className={cn(CP_CHIP, !allDates && i >= 4 && topic !== name && 'max-[639px]:hidden')}
              aria-pressed={topic === name}
              onClick={() => onTopic(name)}
            >
              {name}
            </button>
          ))}
          <button type="button" className={cn(CP_CHIP, 'min-[640px]:hidden')} aria-expanded={allDates} onClick={() => setAllDates((v) => !v)}>
            {allDates ? 'Menos datas' : 'Mais datas'}
          </button>
        </div>
      )}
    </div>
  );
}
