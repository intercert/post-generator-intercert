import type { PostFormat } from '@/lib/formats';
import type { DayTarget } from '@/lib/post-day';
import type { PostResponse } from '@/lib/generate/screen-request';

/** O que falta gravar de um post gerado: no banco, no dia e na posição escolhidos. */
export interface SaveJob {
  data: PostResponse;
  format: PostFormat;
  blob: Blob;
  target: DayTarget;
  /** A posição estava livre quando a geração começou: se alguém a ocupou depois, o post vai para outro lugar. */
  wasFree: boolean;
  /** O item do calendário (se já existe) continua como está; senão ele recebe o tema deste post. */
  keepEntry: boolean;
  topic: string;
  objetivo: string;
}
