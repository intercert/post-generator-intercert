import { cn } from '@/lib/utils';
import { formatAgo } from '../../format';
import { handleOf } from '../../inbox-view';
import type { InboxListProps } from './types';

const STATUS = { pendente: 'Esperando resposta', respondido: 'Respondido', marcado: 'Não precisa responder' } as const;

/** Quem falou com a empresa, uma linha por pessoa. O ponto marca quem espera resposta. */
export default function InboxList({ items, openId, chosen, readAt, onOpen }: InboxListProps) {
  return (
    <ul className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto">
      {items.map((item) => {
        const last = item.mensagens.at(-1);
        const open = item.id === openId;
        const pending = item.situacao === 'pendente';
        return (
          <li key={item.id}>
            <button
              type="button"
              aria-current={open ? 'true' : undefined}
              onClick={() => onOpen(item.id)}
              className={cn(
                'flex w-full cursor-pointer items-center gap-3 rounded-[14px] bg-transparent px-3 py-2.5 text-left text-ink hover:bg-surface-variant',
                open && (chosen ? 'bg-accent-wash hover:bg-accent-wash' : 'md:bg-accent-wash md:hover:bg-accent-wash')
              )}
            >
              <span className="grid size-10 flex-none place-items-center rounded-full bg-surface-variant font-semibold text-muted uppercase" aria-hidden="true">
                {item.autor.charAt(0) || '?'}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-2">
                  <span className={cn('min-w-0 flex-1 truncate text-[0.9375rem]', pending ? 'font-semibold' : 'font-medium')}>{handleOf(item.autor)}</span>
                  <span className="flex-none text-[0.75rem] text-muted">{formatAgo(last?.quando ?? null, readAt)}</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className={cn('min-w-0 flex-1 truncate text-[0.8125rem]', pending ? 'text-ink' : 'text-muted')}>
                    {last?.nossa ? 'Você: ' : ''}
                    {last?.nossa ? last.texto : item.texto}
                  </span>
                  {pending && <span className="size-2 flex-none rounded-full bg-accent-text" aria-hidden="true" />}
                  <span className="sr-only">{STATUS[item.situacao]}</span>
                </span>
              </span>
              {item.post?.imagem && (
                // eslint-disable-next-line @next/next/no-img-element -- miniatura da própria Meta, com endereço que expira
                <img src={item.post.imagem} alt="" className="size-10 flex-none rounded-lg object-cover" referrerPolicy="no-referrer" />
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
