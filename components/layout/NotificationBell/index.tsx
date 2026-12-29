'use client';

// O sino: conta o que espera a decisão do dono (a caixa de Aprovações), os contatos novos, os leads esperando retorno e as preparações que falharam; ao abrir, mostra o
// que está sendo preparado, o que ficou pronto e o caminho até as Aprovações.
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { prepareQueue, usePrepareItems } from '@/hooks/use-prepare';
import { isBusy, type PrepareStatus } from '@/lib/prepare/queue';
import { useFollowUps } from '@/lib/use-follow-ups';
import { useInboxBadge } from '@/lib/use-nav-badges';
import { useNewLeads } from '@/lib/use-new-leads';

const BUTTON =
  'relative grid place-items-center size-9 border border-line rounded-full bg-surface-high text-ink cursor-pointer [transition:border-color_120ms] hover:border-line-strong [@media(max-width:899px)]:size-11';
const COUNT =
  'absolute -top-1.5 -right-1.5 grid place-items-center min-w-5 h-5 px-1 rounded-full bg-pop text-on-pop font-mono text-[0.6875rem] font-bold';
const PANEL =
  'absolute top-[calc(100%_+_8px)] right-0 z-30 flex flex-col gap-1 w-[min(340px,calc(100vw_-_32px))] max-h-[70vh] overflow-y-auto p-2 border border-line rounded-2xl bg-surface shadow-(--shadow-float) [@media(max-width:899px)]:fixed [@media(max-width:899px)]:top-[72px] [@media(max-width:899px)]:right-4';
const LABELS: Record<PrepareStatus, string> = { 'na-fila': 'Na fila', preparando: 'Preparando…', pronto: 'Pronto', falhou: 'Não deu certo' };

export default function NotificationBell() {
  const waiting = useInboxBadge().total;
  const items = usePrepareItems();
  const newLeads = useNewLeads();
  const followUps = useFollowUps();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const busy = items.some(isBusy);
  const count = waiting + newLeads + followUps + items.filter((i) => i.status === 'falhou').length;

  // Fechar a aba no meio interrompe a preparação: o navegador pergunta antes
  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [busy]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  const label = count === 0 ? 'Notificações: nada esperando' : `Notificações: ${count} ${count === 1 ? 'item esperando' : 'itens esperando'} você`;

  return (
    <div className="relative" ref={ref}>
      <button type="button" className={BUTTON} onClick={() => setOpen((v) => !v)} aria-haspopup="dialog" aria-expanded={open} aria-label={label}>
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={busy ? 'motion-safe:animate-pulse' : undefined}>
          <path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9Z" />
          <path d="M10 20a2.2 2.2 0 0 0 4 0" />
        </svg>
        {count > 0 && (
          <span className={COUNT} aria-hidden="true">
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>
      {open && (
        <div className={PANEL} role="dialog" aria-label="Notificações">
          {items.map((item) => (
            <div key={item.key} className="flex items-start gap-2 p-2.5 rounded-xl bg-surface-high" data-status={item.status}>
              <Link href={item.href} className="flex-1 min-w-0 text-ink no-underline" onClick={() => setOpen(false)}>
                <span className="block text-[0.75rem] font-bold text-muted">{LABELS[item.status]}</span>
                <span className="block text-[0.875rem] font-semibold [overflow-wrap:anywhere]">{item.titulo}</span>
                {item.mensagem && <span className="block text-[0.8125rem] text-muted">{item.mensagem}</span>}
              </Link>
              {!isBusy(item) && (
                <button type="button" className="flex-none size-7 rounded-full bg-transparent text-muted cursor-pointer hover:text-ink" onClick={() => prepareQueue.dismiss(item.key)} aria-label={`Limpar o aviso de ${item.titulo}`}>
                  ×
                </button>
              )}
            </div>
          ))}
          {newLeads > 0 && (
            <Link href="/leads" className="p-2.5 rounded-xl text-[0.875rem] font-semibold text-accent-text no-underline hover:bg-surface-high" onClick={() => setOpen(false)}>
              {newLeads} {newLeads === 1 ? 'contato novo' : 'contatos novos'} pelos seus links →
            </Link>
          )}
          {followUps > 0 && (
            <Link href="/leads" className="p-2.5 rounded-xl text-[0.875rem] font-semibold text-accent-text no-underline hover:bg-surface-high" onClick={() => setOpen(false)}>
              {followUps} {followUps === 1 ? 'lead esperando seu retorno' : 'leads esperando seu retorno'} →
            </Link>
          )}
          <Link href="/aprovacoes" className="p-2.5 rounded-xl text-[0.875rem] font-semibold text-accent-text no-underline hover:bg-surface-high" onClick={() => setOpen(false)}>
            {waiting === 0 ? 'Nada esperando sua aprovação' : `${waiting} ${waiting === 1 ? 'item esperando' : 'itens esperando'} sua aprovação →`}
          </Link>
        </div>
      )}
    </div>
  );
}
