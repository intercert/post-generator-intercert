import { OCCASIONS } from './constants';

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
  return (
    <div className="cp-field">
      <label className="cp-label" htmlFor="topic">
        Tema
      </label>
      <textarea
        id="topic"
        className="cp-input cp-textarea"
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
        <div className="cp-suggest" role="group" aria-label="Sugestões de datas comemorativas">
          <span className="cp-suggest-label">Sugestões</span>
          {OCCASIONS.map((name) => (
            <button key={name} type="button" className="cp-chip" aria-pressed={topic === name} onClick={() => onTopic(name)}>
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
