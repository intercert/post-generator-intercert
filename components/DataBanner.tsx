'use client';

import { brandStore, useBrandStatus } from '@/lib/use-brand';
import { calendarStore, useCalendarStatus } from '@/lib/use-calendar';
import { postsStore, usePostsStatus } from '@/lib/post-store';
import { cn } from '@/lib/utils';
import { BTN_QUIET_SM } from '@/components/styles';

/** Avisa quando o banco não responde (e nenhuma tela fica "vazia" sem explicação). */
export default function DataBanner() {
  const states = [useBrandStatus(), useCalendarStatus(), usePostsStatus()];
  const error = states.find((s) => s.status === 'error')?.error;
  if (!error) return null;

  function retry() {
    void brandStore.refresh();
    void calendarStore.refresh();
    void postsStore.refresh();
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mt-4 mx-[clamp(16px,4vw,40px)] px-4 py-3 border-l-4 border-danger rounded-(--radius-card) bg-danger-wash text-danger print:[body:has(.rp-doc)_&]:hidden!" role="alert">
      <div>
        <strong>Os dados não carregaram.</strong> <span>{error}</span>
      </div>
      <button type="button" className={cn(BTN_QUIET_SM, '[@media(max-width:639px)]:min-h-11')} onClick={retry}>
        Tentar de novo
      </button>
    </div>
  );
}
