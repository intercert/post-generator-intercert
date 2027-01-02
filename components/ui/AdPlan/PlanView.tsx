'use client';

import { useState } from 'react';
import { CARD, CHIP, EYEBROW, HINT, btn } from '@/styles/agencia';
import CopyButton from '@/components/ui/CopyButton';
import { agentPrompt, allApproved, approval } from '@/lib/ad-plan/logic';
import { AD_LIMITS, AD_NETWORK_LABEL, isKit, type AdNetwork } from '@/lib/ad-plan/types';
import type { ItemCardProps, PlanViewProps } from './types';

const BOX = 'flex flex-col gap-2 min-w-0 p-3.5 border border-line rounded-(--radius-control) bg-surface-high [overflow-wrap:anywhere]';
const H3 = 'text-[1rem] font-semibold';

function ItemCard({ item, busy, onItem }: ItemCardProps) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <div className={BOX}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={EYEBROW}>{item.titulo}</span>
        <span className="flex flex-wrap gap-2">
          {draft === null && (
            <button type="button" className={btn('quiet', 'sm')} disabled={busy} onClick={() => setDraft(item.valor)}>
              Mudar
            </button>
          )}
          <button
            type="button"
            className={btn(item.aprovado ? 'primary' : 'quiet', 'sm')}
            aria-pressed={item.aprovado}
            disabled={busy || draft !== null}
            onClick={() => onItem(item.id, { aprovado: !item.aprovado })}
          >
            {item.aprovado ? '✓ Aprovado' : 'Aprovar'}
          </button>
        </span>
      </div>
      {draft === null ? (
        <p className="font-semibold whitespace-pre-wrap">{item.valor}</p>
      ) : (
        <>
          <textarea
            className="w-full min-h-24 p-3 border border-line-strong rounded-(--radius-control) bg-surface text-ink"
            aria-label={`Novo valor de ${item.titulo}`}
            maxLength={AD_LIMITS.valor}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <div className="flex gap-2">
            <button
              type="button"
              className={btn('primary', 'sm')}
              disabled={!draft.trim()}
              onClick={() => {
                onItem(item.id, { valor: draft });
                setDraft(null);
              }}
            >
              Salvar
            </button>
            <button type="button" className={btn('quiet', 'sm')} onClick={() => setDraft(null)}>
              Cancelar
            </button>
          </div>
        </>
      )}
      <p className="text-muted text-[0.8125rem]">
        <strong className="text-ink">Por quê:</strong> {item.alterado ? 'ajustado por você.' : item.motivo}
      </p>
    </div>
  );
}

/** A análise, os itens para aprovar e, no fim, o prompt para o agente. */
export default function PlanView({ plan, brief, empresa, busy, onItem, onApproveAll }: PlanViewProps) {
  const [tab, setTab] = useState<AdNetwork>(plan.canais[0].rede);
  const [asked, setAsked] = useState<AdNetwork | null>(null);
  const rede = plan.canais.some((c) => c.rede === tab) ? tab : plan.canais[0].rede;
  const { aprovados, total } = approval(plan);
  const division = plan.itens.find((i) => i.rede === 'geral' && !isKit(i));
  const kit = plan.itens.filter(isKit);
  const prompt = asked ? agentPrompt(plan, asked, brief, empresa) : null;

  return (
    <>
      <section className={`${CARD} gap-3`} aria-label="Momento do mercado">
        <h3 className={H3}>1. Momento do mercado</h3>
        {plan.momento.map((m, i) => (
          <div key={i} className={BOX}>
            <p>{m.texto}</p>
            <span className="flex flex-wrap gap-1.5">
              {m.fontes.length === 0 && <span className={`${CHIP} bg-warn-wash text-warn-text`}>leitura da IA, sem fonte</span>}
              {plan.fontes
                .filter((f) => m.fontes.includes(f.n))
                .map((f) => (
                  <a key={f.n} className={`${CHIP} bg-accent-wash text-accent-text`} href={f.url} target="_blank" rel="noreferrer noopener" title={f.titulo}>
                    fonte {f.n}
                  </a>
                ))}
            </span>
          </div>
        ))}
      </section>

      <section className={`${CARD} gap-3`} aria-label="Onde anunciar">
        <h3 className={H3}>2. Onde anunciar</h3>
        <div className="grid gap-2.5 min-[640px]:grid-cols-2">
          {plan.canais.map((c) => (
            <div key={c.rede} className={`${BOX} ${c.principal ? 'border-accent' : ''}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className={H3}>{AD_NETWORK_LABEL[c.rede]}</h4>
                <span className={`${CHIP} bg-accent-wash text-accent-text`}>{c.principal ? 'começar aqui' : 'apoio'}</span>
              </div>
              <p className="text-muted text-[0.8125rem]">
                <strong className="text-ink">Por quê:</strong> {c.motivo}
              </p>
            </div>
          ))}
        </div>
        {division && <ItemCard item={division} busy={busy} onItem={onItem} />}
        {plan.avisos.length > 0 && (
          <ul className="m-0 px-4 py-3 pl-8 list-disc border border-warn rounded-(--radius-control) bg-warn-wash text-[0.875rem]" role="note">
            {plan.avisos.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        )}
      </section>

      <section className={`${CARD} gap-3`} aria-label="Configuração">
        <h3 className={H3}>3. Configuração, item por item</h3>
        <div className="flex flex-wrap gap-2" role="tablist">
          {plan.canais.map((c) => (
            <button key={c.rede} type="button" role="tab" aria-selected={c.rede === rede} className={btn(c.rede === rede ? 'primary' : 'quiet', 'sm')} onClick={() => setTab(c.rede)}>
              {AD_NETWORK_LABEL[c.rede]}
            </button>
          ))}
        </div>
        {plan.itens
          .filter((i) => i.rede === rede)
          .map((i) => (
            <ItemCard key={i.id} item={i} busy={busy} onItem={onItem} />
          ))}
      </section>

      {kit.length > 0 && (
        <section className={`${CARD} gap-3`} aria-label="Anúncios prontos">
          <h3 className={H3}>4. Anúncios prontos para testar</h3>
          {kit.map((i) => (
            <ItemCard key={i.id} item={i} busy={busy} onItem={onItem} />
          ))}
        </section>
      )}

      <section className={`${CARD} gap-3`} aria-label="Prompt para o agente">
        <h3 className={H3}>{kit.length > 0 ? 5 : 4}. Prompt para o seu agente de IA</h3>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={HINT} role="status">
            {aprovados} de {total} itens aprovados
          </span>
          <span className="flex flex-wrap gap-2">
            {!allApproved(plan) && (
              <button type="button" className={btn('quiet', 'sm')} disabled={busy} onClick={onApproveAll}>
                Aprovar todos
              </button>
            )}
            {plan.canais.map((c) => (
              <button key={c.rede} type="button" className={btn('primary', 'sm')} disabled={busy || !allApproved(plan)} onClick={() => setAsked(c.rede)}>
                Gerar prompt · {AD_NETWORK_LABEL[c.rede]}
              </button>
            ))}
          </span>
        </div>
        {prompt && (
          <>
            <div className="flex justify-end">
              <CopyButton key={prompt} text={prompt} label="o prompt" />
            </div>
            <pre className="m-0 p-3.5 border border-line rounded-(--radius-control) bg-surface-high text-[0.8125rem] whitespace-pre-wrap [overflow-wrap:anywhere]">{prompt}</pre>
          </>
        )}
      </section>
    </>
  );
}
