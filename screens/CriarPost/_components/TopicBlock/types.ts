export interface TopicBlockProps {
  topic: string;
  /** Mostra as datas comemorativas como sugestões (no post, quando o tema não veio de um dia do calendário). */
  suggestions?: boolean;
  /** Liga o campo à mensagem de erro do formulário. */
  errorId?: string;
  /** Cada modo tem o seu: os três ficam montados ao mesmo tempo. */
  id?: string;
  rows?: number;
  maxLength?: number;
  placeholder?: string;
  disabled?: boolean;
  onTopic: (topic: string) => void;
  /** Ctrl ou ⌘ + Enter envia o formulário sem sair do campo. */
  onSubmit: () => void;
}
