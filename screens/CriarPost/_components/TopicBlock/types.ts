export interface TopicBlockProps {
  topic: string;
  /** true quando o tema veio de um dia do calendário; aí as sugestões de datas não aparecem. */
  fromCalendar: boolean;
  /** Liga o campo à mensagem de erro do formulário. */
  hasError: boolean;
  onTopic: (topic: string) => void;
  /** Ctrl ou ⌘ + Enter gera o post sem sair do campo. */
  onSubmit: () => void;
}
