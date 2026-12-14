import { OCCASIONS } from './constants';

/** Passos 1: o tema do post (com as datas comemorativas de atalho) e o objetivo. */
export default function TopicBlock({
  topic,
  objetivo,
  fromCalendar,
  hasError,
  onTopic,
  onObjetivo
}: {
  topic: string;
  objetivo: string;
  /** true quando o tema veio de um dia do calendário; aí as datas de atalho não aparecem. */
  fromCalendar: boolean;
  /** Liga o campo à mensagem de erro do formulário. */
  hasError: boolean;
  onTopic: (topic: string) => void;
  onObjetivo: (objetivo: string) => void;
}) {
  return (
    <div className="block">
      <label className="q" htmlFor="topic">
        <span className="step-num" aria-hidden="true">
          1
        </span>
        Sobre o que é o post?
      </label>
      <input
        id="topic"
        className="input"
        type="text"
        value={topic}
        maxLength={500}
        onChange={(e) => onTopic(e.target.value)}
        placeholder="Ex.: Dia da Mulher"
        aria-describedby={hasError ? 'form-error' : undefined}
      />
      {!fromCalendar && (
        <div className="chips">
          {OCCASIONS.map((name) => (
            <button
              key={name}
              type="button"
              className="chip"
              aria-pressed={topic === name}
              onClick={() => onTopic(name)}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      <label className="sub-q" htmlFor="objetivo">
        O que você quer com este post? <span className="optional">(opcional)</span>
      </label>
      <input
        id="objetivo"
        className="input"
        type="text"
        value={objetivo}
        maxLength={300}
        onChange={(e) => onObjetivo(e.target.value)}
        placeholder="Ex.: postar para engajamento"
      />
    </div>
  );
}
