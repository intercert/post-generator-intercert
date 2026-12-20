import { BTN_PRIMARY, BTN_QUIET } from '@/styles/painel';
import Card from '@/components/ui/Card';
import Eyebrow from '@/components/ui/Eyebrow';
import type { ClientCardViewProps } from './types';

/** Texto de apoio do cartão e da gaveta. */
const SUB = 'text-[0.8125rem] text-muted';

/** A etiqueta do cartão (Em uso, Ativo, Inativo); vira botão quando há sugestões de memória esperando. */
const BADGE =
  'flex-none rounded-full border border-line px-2.5 py-[3px] text-[0.75rem] font-semibold data-[tone=off]:bg-surface-high data-[tone=off]:text-muted data-[tone=on]:border-ok data-[tone=on]:bg-ok-wash data-[tone=on]:text-ok data-[tone=use]:border-accent-text data-[tone=use]:text-accent-text';

const DD = 'mt-0.5 text-[0.9375rem] [overflow-wrap:anywhere]';

export default function ClientCardView({
  client,
  inUse,
  selected,
  busy,
  pendingMemory,
  onOpen,
  onOpenMemory,
  onWork
}: ClientCardViewProps) {
  return (
    <Card className={`gap-3.5!${selected ? ' border-accent-text!' : ''}${client.ativo ? '' : ' border-dashed! opacity-70'}`} label={`Cliente ${client.nome}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="mb-0.5 font-display text-[1.25rem] font-semibold tracking-[-0.02em] [overflow-wrap:anywhere]">{client.nome}</h2>
          <p className={SUB}>{client.responsavel ? `Responsável: ${client.responsavel}` : 'Sem responsável na ficha'}</p>
        </div>
        <span className={BADGE} data-tone={inUse ? 'use' : client.ativo ? 'on' : 'off'}>
          {inUse ? 'Em uso' : client.ativo ? 'Ativo' : 'Inativo'}
        </span>
      </div>
      <dl className="grid grid-cols-[1fr] gap-2.5">
        <div>
          <dt>
            <Eyebrow>Instagram</Eyebrow>
          </dt>
          <dd className={DD}>
            {client.instagram ? `@${client.instagram}` : 'Não informado'}
            <small className={SUB}>{client.instagramConectado ? ' · conta conectada' : ' · sem conta conectada'}</small>
          </dd>
        </div>
        <div>
          <dt>
            <Eyebrow>Posts do mês</Eyebrow>
          </dt>
          <dd className={DD}>{client.postsDoMes}</dd>
        </div>
      </dl>
      {pendingMemory > 0 ? (
        <button type="button" className={`${BADGE} cursor-pointer self-start`} data-tone="use" onClick={onOpenMemory}>
          {pendingMemory} {pendingMemory === 1 ? 'sugestão de memória espera você' : 'sugestões de memória esperam você'}
        </button>
      ) : null}
      <div className="mt-auto flex flex-wrap gap-2">
        <button type="button" className={BTN_QUIET} onClick={onOpen}>
          Abrir ficha
        </button>
        {!inUse && client.ativo ? (
          <button type="button" className={BTN_PRIMARY} onClick={onWork} disabled={busy}>
            {busy ? 'Trocando…' : 'Trabalhar com este'}
          </button>
        ) : null}
      </div>
    </Card>
  );
}
