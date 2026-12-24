import { useState } from 'react';
import { OCCASIONS } from '@/lib/generate/screen-constants';
import { cn } from '@/lib/utils';
import { CP_CHIP, CP_FIELD, CP_INPUT, CP_LABEL, CP_SUGGEST, CP_SUGGEST_LABEL, CP_TEXTAREA } from '@/styles/criar-post';
import { SUBJECT_LIMITS } from '../../modes';
import type { TopicBlockProps } from './types';

/** O tema, o mesmo campo nos três modos (no post, com as datas comemorativas como sugestões discretas logo abaixo). */
export default function TopicBlock({
  topic,
  suggestions = false,
  errorId,
  id = 'topic',
  rows = 4,
  maxLength = SUBJECT_LIMITS.postTema,
  placeholder = 'Ex.: Dia da Mulher, ou uma campanha com o que a IA precisa saber',
  disabled,
  onTopic,
  onSubmit
}: TopicBlockProps) {
  const [allDates, setAllDates] = useState(false);
  return (
    <div className={CP_FIELD}>
      <label className={CP_LABEL} htmlFor={id}>
        Tema
      </label>
      <textarea
        id={id}
        className={cn(CP_INPUT, CP_TEXTAREA)}
        rows={rows}
        value={topic}
        maxLength={maxLength}
        disabled={disabled}
        onChange={(e) => onTopic(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            onSubmit();
          }
        }}
        placeholder={placeholder}
        aria-describedby={errorId}
      />
      {suggestions && (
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
