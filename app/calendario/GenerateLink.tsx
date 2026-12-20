'use client';

// "Gerar post" do Calendário: quando o dia já tem um post salvo, gerar de novo o substitui e por isso pede confirmação.
import { confirmDialog } from '@/components/ui/ConfirmDialog';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { entryKey, type EntryStatus, type Slot } from '@/lib/calendar';
import { regenerateWarning } from '@/lib/calendar-warnings';
import { usePostsStatus, useSavedPosts } from '@/lib/post-store';
import { lookupSchedule } from './publicacao-client';

export async function confirmRegenerate(date: string, slot: Slot, status?: EntryStatus): Promise<boolean> {
  return confirmDialog({ title: 'Gerar de novo?', text: regenerateWarning(await lookupSchedule(date, slot, status)), confirmLabel: 'Gerar de novo', danger: true });
}

export default function GenerateLink({
  date,
  slot,
  status,
  className,
  children
}: {
  date: string;
  slot: Slot;
  status?: EntryStatus;
  className: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const post = useSavedPosts()[entryKey(date, slot)];
  // Se a lista de posts não carregou, não dá para saber se há um salvo: pergunta por garantia
  const unknown = usePostsStatus().status === 'error';
  const href = `/?data=${date}&pos=${slot}&auto=1`;

  if (!post && !unknown) {
    return (
      <Link className={className} href={href}>
        {children}
      </Link>
    );
  }
  // Botão, e não link: abrir em outra aba geraria sem passar pela confirmação
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        if (await confirmRegenerate(date, slot, status)) router.push(href);
      }}
    >
      {children}
    </button>
  );
}
