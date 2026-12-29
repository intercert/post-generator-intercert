import type { CaixaKind } from '@/lib/inbox-social/types';

export interface ReplyBoxProps {
  kind: CaixaKind;
  /** ID do comentário ou da conversa. */
  id: string;
  autor: string;
  /** O texto que se responde. */
  texto: string;
  /** Legenda do post ou mensagens anteriores, para a IA. */
  contexto: string[];
  onSent: () => void;
}
