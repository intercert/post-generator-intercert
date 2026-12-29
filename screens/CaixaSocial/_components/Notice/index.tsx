import { cn } from '@/lib/utils';
import { splitNotice } from '../../inbox-view';
import type { NoticeProps } from './types';

/** Erro ou aviso da leitura: o resumo à vista e o passo a passo, que é longo, recolhido. */
export default function Notice({ message, tone }: NoticeProps) {
  const { resumo, comoResolver } = splitNotice(message);
  return (
    <div role={tone === 'erro' ? 'alert' : undefined} className={cn('rounded-[14px] px-3.5 py-3 text-[0.8125rem] break-words', tone === 'erro' ? 'bg-danger-wash text-danger' : 'bg-warn-wash text-warn-text')}>
      <p className="font-medium">{resumo}</p>
      {comoResolver && (
        <details className="mt-1.5">
          <summary className="cursor-pointer font-semibold">Como resolver</summary>
          <p className="mt-1.5 text-ink">{comoResolver}</p>
        </details>
      )}
    </div>
  );
}
