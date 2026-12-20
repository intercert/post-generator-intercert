import type { ReactNode } from 'react';

export interface Props {
  title: string;
  description?: string;
  onClose: () => void;
  /** Se informado, o conteúdo vira um formulário e o rodapé pode ter botão submit. */
  onSubmit?: (e: React.FormEvent) => void;
  footer: ReactNode;
  children: ReactNode;
}
