import { CARD, NOTICE_TEXT, NOTICE_TITLE, PAGE } from '../../ui';
import type { NoticeProps } from './types';

export default function Notice({ titulo, texto }: NoticeProps) {
  return (
    <main className={PAGE}>
      <section className={`${CARD} items-start`} role="status">
        <h1 className={NOTICE_TITLE}>{titulo}</h1>
        <p className={NOTICE_TEXT}>{texto}</p>
      </section>
    </main>
  );
}
