import { initials, isWon } from '@/lib/leads/crm-lista-view';
import { cn } from '@/lib/utils';
import type { CrmLeadAvatarProps, CrmLeadStatusProps } from './types';

export function CrmLeadAvatar({ lead, size = 'md' }: CrmLeadAvatarProps) {
  return (
    <span aria-hidden="true" className={cn('grid flex-none place-items-center rounded-full bg-accent-wash font-semibold text-accent-text', size === 'lg' ? 'size-16 text-[1.25rem]' : 'size-11 text-[0.875rem]')}>
      {initials(lead.nome)}
    </span>
  );
}

export function CrmLeadStatus({ lead }: CrmLeadStatusProps) {
  const won = isWon(lead);
  return (
    <span className={cn('inline-flex flex-none items-center rounded-full px-3 py-1 text-[0.75rem] font-semibold whitespace-nowrap', won ? 'bg-ok-wash text-ok' : 'border border-line text-muted')}>
      {won ? 'Ganho' : 'Não ganho'}
    </span>
  );
}
