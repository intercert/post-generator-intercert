'use client';

import { useState } from 'react';
import CopyButton from '@/components/ui/CopyButton';
import { apiJson, jsonRequest } from '@/lib/api-client';
import { LINK_ORIGIN_LABEL } from '@/lib/capture/types';
import { formatDay } from '@/lib/leads/lead-view';
import { BTN_QUIET_SM, ERROR_BOX, PN_NOTE } from '@/styles/painel';
import type { LinkListProps } from './types';

export default function LinkList({ links, baseUrl, onChanged }: LinkListProps) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  async function change(id: string, edit: { ativo?: boolean; naBio?: boolean }) {
    setBusy(id);
    setError('');
    try {
      await apiJson(`/api/links/${encodeURIComponent(id)}`, jsonRequest('PATCH', edit));
      await onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível alterar o link.');
    } finally {
      setBusy('');
    }
  }

  return (
    <section className="flex flex-col gap-3" aria-labelledby="captura-links">
      <h2 id="captura-links" className="font-display text-[1.25rem] font-semibold">
        Seus links
      </h2>
      {error && (
        <p className={ERROR_BOX} role="alert">
          {error}
        </p>
      )}
      <ul className="flex flex-col gap-3">
        {links.map((link) => {
          const address = `${baseUrl ?? ''}/c/${link.codigo}`;
          return (
            <li key={link.id} className="flex flex-col gap-2 p-4 border border-line rounded-2xl bg-surface">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-semibold [overflow-wrap:anywhere]">{link.titulo}</p>
                  <p className={PN_NOTE}>
                    {LINK_ORIGIN_LABEL[link.origem]}
                    {link.date ? ` de ${formatDay(link.date)}${link.slot && link.slot > 1 ? `, ${link.slot}º do dia` : ''}` : ''} · abre {link.destino === 'whatsapp' ? 'o WhatsApp' : link.destino === 'site' ? 'o seu site' : 'o formulário'}
                    {link.naBio && link.ativo ? ' · na página do perfil' : ''}
                    {link.ativo ? '' : ' · Desativado'}
                  </p>
                </div>
                <p className="flex-none text-right">
                  <strong className="block font-mono text-[1.25rem] leading-tight font-medium tabular-nums">{link.cliques}</strong>
                  <span className={PN_NOTE}>{link.cliques === 1 ? 'clique' : 'cliques'}</span>
                </p>
              </div>
              <p className="font-mono text-[0.8125rem] [overflow-wrap:anywhere]">{address}</p>
              <div className="flex flex-wrap items-center gap-2">
                {baseUrl && <CopyButton text={address} label={`o endereço de ${link.titulo}`} />}
                <button type="button" className={BTN_QUIET_SM} disabled={busy === link.id} onClick={() => void change(link.id, { naBio: !link.naBio })}>
                  {link.naBio ? 'Tirar do perfil' : 'Mostrar no perfil'}
                </button>
                <button type="button" className={BTN_QUIET_SM} disabled={busy === link.id} onClick={() => void change(link.id, { ativo: !link.ativo })}>
                  {link.ativo ? 'Desativar' : 'Reativar'}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
