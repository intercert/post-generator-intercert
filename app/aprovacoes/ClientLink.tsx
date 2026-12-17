'use client';

import { useRef, useState } from 'react';
import type { ClientLinkStatus } from '@/lib/agents/client-approval';
import type { InboxItem } from '@/lib/agents/inbox';
import { answeredBy, canSendToClient, clientBadge, taskIdOf, validityLabel } from '@/lib/agents/client-approval-view';
import { cancelClientLink, createClientLink, fetchClientLink } from './inbox-client';

/** O selo do cartão: "Cliente aprovou", "Cliente pediu ajustes: …" ou "Aguardando o cliente". Só informa; não decide nada. */
export function ClientBadge({ status }: { status: ClientLinkStatus | null | undefined }) {
  const badge = clientBadge(status);
  if (!badge) return null;
  return (
    <p className="ap-client-badge" data-tom={badge.tom}>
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
    <section className="ap-block ap-client" aria-label="Aprovação do cliente">
      <h3>Aprovação do cliente</h3>

      {answered && status && (
        <div className="ap-client-answer" data-tom={status.estado === 'aprovado' ? 'ok' : 'ajustes'} role="status">
          <p>
            <strong>{status.estado === 'aprovado' ? 'Cliente aprovou' : 'Cliente pediu ajustes'}</strong> · {answeredBy(status)}
          </p>
          {status.comentario && <p className="ap-client-comment">{status.comentario}</p>}
          <p className="ap-soft">Isto só informa você. A tarefa continua esperando a sua decisão aqui.</p>
        </div>
      )}

      {waiting && status && (
        <p className="ap-soft" role="status">
          Aguardando o cliente. {validityLabel(status.expiraEm)}
        </p>
      )}
      {status?.estado === 'expirado' && <p className="ap-soft">O último link venceu sem resposta.</p>}

      {url && (
        <div className="ap-client-link">
          <label className="ap-field">
            <span className="label">Link para mandar ao cliente</span>
            <input ref={field} className="input" readOnly value={url} onFocus={(e) => e.currentTarget.select()} />
          </label>
          <div className="ap-actions">
            <button type="button" className="btn btn-primary btn-small" onClick={() => void copy()}>
              {copied ? 'Link copiado' : 'Copiar link'}
            </button>
          </div>
          <p className="ap-soft">Por segurança o link aparece só agora. Se perder, gere outro: o anterior deixa de valer. Quem tiver o link vê o post sem fazer login.</p>
        </div>
      )}

      <div className="ap-actions">
        <button type="button" className="btn btn-quiet btn-small" disabled={busy !== null} onClick={() => void create(taskId)}>
          {busy === 'criar' ? 'Gerando…' : waiting ? 'Gerar outro link' : answered ? 'Enviar de novo ao cliente' : 'Enviar para o cliente aprovar'}
        </button>
        {waiting && (
          <button type="button" className="btn btn-quiet btn-small" disabled={busy !== null} onClick={() => void cancel(taskId)}>
            {busy === 'cancelar' ? 'Cancelando…' : 'Cancelar link'}
          </button>
        )}
      </div>
      {!status && !url && <p className="ap-soft">Gera um link para o cliente ver o post e responder “Aprovado” ou “Pedir ajustes”, sem entrar no painel. Vale 7 dias.</p>}
      {error && (
        <p role="alert" className="ap-error">
          {error}
        </p>
      )}
    </section>
  );
}
