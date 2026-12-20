'use client';

import { useRef, useState } from 'react';
import type { ClientLinkStatus } from '@/lib/agents/client-approval';
import type { InboxItem } from '@/lib/agents/inbox';
import { answeredBy, canSendToClient, clientBadge, taskIdOf, validityLabel } from '@/lib/agents/client-approval-view';
import { FORM_INPUT, FORM_LABEL, btn } from '@/styles/agencia';
import { cancelClientLink, createClientLink, fetchClientLink } from '@/lib/agents/inbox-client';
import { ACTIONS, BLOCK, BLOCK_ERROR, BLOCK_SOFT, BLOCK_TITLE, BLOCK_TEXT, FIELD } from '@/styles/aprovacoes';

const BADGE_TONE: Record<string, string> = {
  ok: 'border-ok bg-ok-wash text-ok',
  ajustes: 'border-warn bg-warn-wash text-warn-text',
  espera: 'border-line-strong bg-surface-high text-ink'
};

/** O selo do cartão: "Cliente aprovou", "Cliente pediu ajustes: …" ou "Aguardando o cliente". Só informa; não decide nada. */
export function ClientBadge({ status }: { status: ClientLinkStatus | null | undefined }) {
  const badge = clientBadge(status);
  if (!badge) return null;
  return (
    <p className={`inline-block mt-1.5 px-2.5 py-[3px] border rounded-full text-[0.8125rem] leading-[1.35] [overflow-wrap:anywhere] ${BADGE_TONE[badge.tom] ?? 'border-line bg-surface-high text-muted'}`}>
      {badge.texto}
    </p>
  );
}

interface Props {
  item: InboxItem;
  /** Chamado depois de criar ou cancelar um link, para a caixa recarregar o selo dos cartões. */
  onChanged: () => void;
}

/**
 * "Enviar para o cliente aprovar", na gaveta de uma arte ou de um post. Gera o link (o endereço aparece uma vez, com
 * "Copiar link" e a validade), deixa cancelar e mostra a resposta do cliente. A resposta NÃO aprova nem recusa a tarefa:
 * só informa; quem decide continua sendo o dono (AD-8).
 */
export default function ClientLink({ item, onChanged }: Props) {
  const taskId = taskIdOf(item);
  const [status, setStatus] = useState<ClientLinkStatus | null>(item.cliente ?? null);
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState<'criar' | 'cancelar' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const field = useRef<HTMLInputElement>(null);

  if (!taskId || !canSendToClient(item)) return null;

  async function create(id: string) {
    setBusy('criar');
    setError(null);
    setCopied(false);
    try {
      const made = await createClientLink(id);
      setUrl(made.url);
      setStatus(await fetchClientLink(id));
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível gerar o link.');
    } finally {
      setBusy(null);
    }
  }

  async function cancel(id: string) {
    setBusy('cancelar');
    setError(null);
    try {
      await cancelClientLink(id);
      setUrl(null);
      setStatus(await fetchClientLink(id));
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível cancelar o link.');
    } finally {
      setBusy(null);
    }
  }

  async function copy() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // sem permissão de área de transferência: seleciona o campo para o dono copiar à mão
      field.current?.select();
    }
  }

  const waiting = status?.estado === 'aguardando';
  const answered = status?.estado === 'aprovado' || status?.estado === 'ajustes';

  return (
    <section className={BLOCK} aria-label="Aprovação do cliente">
      <h3 className={BLOCK_TITLE}>Aprovação do cliente</h3>

      {answered && status && (
        <div className={`flex flex-col gap-1.5 px-3 py-2.5 border rounded-[10px] ${status.estado === 'aprovado' ? BADGE_TONE.ok : BADGE_TONE.ajustes}`} role="status">
          <p className={BLOCK_TEXT}>
            <strong>{status.estado === 'aprovado' ? 'Cliente aprovou' : 'Cliente pediu ajustes'}</strong> · {answeredBy(status)}
          </p>
          {status.comentario && <p className={`${BLOCK_TEXT} whitespace-pre-wrap [overflow-wrap:anywhere]`}>{status.comentario}</p>}
          <p className="text-[0.9375rem] opacity-85">Isto só informa você. A tarefa continua esperando a sua decisão aqui.</p>
        </div>
      )}

      {waiting && status && (
        <p className={BLOCK_SOFT} role="status">
          Aguardando o cliente. {validityLabel(status.expiraEm)}
        </p>
      )}
      {status?.estado === 'expirado' && <p className={BLOCK_SOFT}>O último link venceu sem resposta.</p>}

      {url && (
        <div className="flex flex-col gap-2">
          <label className={FIELD}>
            <span className={FORM_LABEL}>Link para mandar ao cliente</span>
            <input ref={field} className={`${FORM_INPUT} font-mono text-[0.8125rem]`} readOnly value={url} onFocus={(e) => e.currentTarget.select()} />
          </label>
          <div className={ACTIONS}>
            <button type="button" className={btn('primary', 'sm')} onClick={() => void copy()}>
              {copied ? 'Link copiado' : 'Copiar link'}
            </button>
          </div>
          <p className={BLOCK_SOFT}>Por segurança o link aparece só agora. Se perder, gere outro: o anterior deixa de valer. Quem tiver o link vê o post sem fazer login.</p>
        </div>
      )}

      <div className={ACTIONS}>
        <button type="button" className={btn('quiet', 'sm')} disabled={busy !== null} onClick={() => void create(taskId)}>
          {busy === 'criar' ? 'Gerando…' : waiting ? 'Gerar outro link' : answered ? 'Enviar de novo ao cliente' : 'Enviar para o cliente aprovar'}
        </button>
        {waiting && (
          <button type="button" className={btn('quiet', 'sm')} disabled={busy !== null} onClick={() => void cancel(taskId)}>
            {busy === 'cancelar' ? 'Cancelando…' : 'Cancelar link'}
          </button>
        )}
      </div>
      {!status && !url && <p className={BLOCK_SOFT}>Gera um link para o cliente ver o post e responder “Aprovado” ou “Pedir ajustes”, sem entrar no painel. Vale 7 dias.</p>}
      {error && (
        <p role="alert" className={BLOCK_ERROR}>
          {error}
        </p>
      )}
    </section>
  );
}
