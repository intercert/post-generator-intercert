import { PN_EMPTY, PN_EMPTY_ACTIONS, PN_EMPTY_H2, PN_EMPTY_P } from '@/styles/painel';
import type { NoticeProps } from './types';

/** Cartão de um estado da tela: o que aconteceu e o que fazer. */
export default function Notice({ title, children, actions }: NoticeProps) {
  return (
    <div className={PN_EMPTY} role="status">
      <h2 className={PN_EMPTY_H2}>{title}</h2>
      <div className={PN_EMPTY_P}>{children}</div>
      {actions && <div className={PN_EMPTY_ACTIONS}>{actions}</div>}
    </div>
  );
}
