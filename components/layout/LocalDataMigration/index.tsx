'use client';

import { useEffect, useState } from 'react';
import {
  localTotal,
  markMigrationHandled,
  migrationDismissed,
  readLocalData,
  sendLocalData,
  type LocalData
} from '@/lib/migrate-local';
import { postsStore } from '@/lib/post-store';
import { useRemote } from '@/lib/remote-store';
import { DEFAULT_WORKSPACE_SLUG } from '@/lib/clients';
import { brandStore } from '@/hooks/use-brand';
import { useClients } from '@/hooks/use-clients';
import { calendarStore } from '@/hooks/use-calendar';
import { cn } from '@/lib/utils';
import { BTN_PRIMARY_SM, BTN_QUIET_SM } from '@/styles/geral';

/**
 * Se o banco está vazio mas este navegador guarda dados das versões anteriores (identidade, calendário,
 * posts), oferece enviá-los uma vez. Os dados do navegador não são apagados.
 */
export default function LocalDataMigration() {
  const brand = useRemote(brandStore);
  const calendar = useRemote(calendarStore);
  const posts = useRemote(postsStore);

  const [local, setLocal] = useState<LocalData | null>(null);
  const [phase, setPhase] = useState<'idle' | 'working' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const clients = useClients();

  // Os dados do navegador são da época de uma empresa só: só se oferecem para a empresa padrão, nunca para um cliente novo e vazio
  const onDefaultClient = clients.status === 'ready' && clients.data.clients.find((c) => c.id === clients.data.activeId)?.slug === DEFAULT_WORKSPACE_SLUG;
  const ready = onDefaultClient && [brand, calendar, posts].every((s) => s.status === 'ready');
  const databaseEmpty = brand.data === null && calendar.data.length === 0 && Object.keys(posts.data).length === 0;

  useEffect(() => {
    if (!ready || !databaseEmpty || migrationDismissed()) return;
    let cancelled = false;
    readLocalData().then((data) => {
      if (!cancelled) setLocal(data);
    });
    return () => {
      cancelled = true;
    };
  }, [ready, databaseEmpty]);

  async function send() {
    if (!local) return;
    setPhase('working');
    const failure = await sendLocalData(local);
    if (failure) {
      setPhase('error');
      setMessage(failure);
      return;
    }
    markMigrationHandled();
    setPhase('done');
    setMessage('Pronto: identidade, calendário e posts deste navegador agora estão no banco.');
  }

  function dismiss() {
    markMigrationHandled();
    setLocal(null);
  }

  if (phase === 'done') {
    return (
      <p className="mb-5 px-4 py-3 rounded-lg bg-ok-wash text-ok font-[650] print:[body:has(.rp-doc)_&]:hidden!" role="status">
        {message}
      </p>
    );
  }

  if (!local || localTotal(local) === 0 || !databaseEmpty) return null;

  const parts = [
    local.brand ? 'a identidade visual' : '',
    local.entries.length ? `${local.entries.length} ${local.entries.length === 1 ? 'dia' : 'dias'} do calendário` : '',
    local.posts.length ? `${local.posts.length} ${local.posts.length === 1 ? 'post gerado' : 'posts gerados'}` : ''
  ].filter(Boolean);

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mt-4 mx-[clamp(16px,4vw,40px)] px-4 py-3 border-l-4 border-pop rounded-(--radius-card) bg-accent-wash text-ink print:[body:has(.rp-doc)_&]:hidden!" role="region" aria-label="Dados antigos deste navegador">
      <p className="max-w-[70ch]">
        <strong>Encontrei dados salvos só neste navegador:</strong> {parts.join(', ')}. Enviar para o banco para a equipe
        toda usar? Os dados daqui não são apagados.
        {phase === 'error' && <span className="text-danger"> Não deu certo: {message}</span>}
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={cn(BTN_PRIMARY_SM, 'flex-none [@media(max-width:639px)]:min-h-11')} onClick={send} disabled={phase === 'working'}>
          {phase === 'working' ? 'Enviando…' : 'Enviar para o banco'}
        </button>
        <button type="button" className={cn(BTN_QUIET_SM, 'flex-none [@media(max-width:639px)]:min-h-11')} onClick={dismiss} disabled={phase === 'working'}>
          Agora não
        </button>
      </div>
    </div>
  );
}
