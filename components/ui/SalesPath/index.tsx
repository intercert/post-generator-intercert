'use client';

import Link from 'next/link';
import { useEffect, useState, type CSSProperties } from 'react';
import CopyButton from '@/components/ui/CopyButton';
import { formatReais, saleRoom } from '@/lib/ad-plan/margin';
import {
  CHANNEL_SUMMARY,
  PAID_CHANNELS,
  PRIORITIES,
  SALES_CHANNELS,
  SALES_CHANNEL_LABEL,
  SITE_RULE,
  SITE_SUGGESTIONS,
  biggestLoss,
  networkLabel,
  salesPath,
  stageNumbers,
  type PathData,
  type PathStageId,
  type SalesChannel
} from '@/lib/ad-plan/path';
import { measurementPrompt } from '@/lib/ad-plan/path-prompt';
import { AD_NETWORKS, type AdNetwork } from '@/lib/ad-plan/types';
import type { AdsReport } from '@/lib/ads/types';
import { apiJson } from '@/lib/api-client';
import type { ResultRow } from '@/lib/capture/types';
import type { LeadView } from '@/lib/leads/lead-types';
import { CARD, CHIP, EYEBROW, FIELD, FIELD_INPUT, FOCUS_RING, HINT, LABEL, btn } from '@/styles/agencia';
import type { MoneyFieldProps, SalesPathProps, StagePanelProps } from './types';

const H3 = 'text-[1rem] font-semibold';
const BOX = 'flex flex-col gap-2 min-w-0 p-4 border border-line rounded-(--radius-control) bg-surface-high';
const SUMMARY = `w-fit text-accent-text text-[0.875rem] font-semibold cursor-pointer ${FOCUS_RING}`;

function StagePanel({ stage, position, numbers, loss }: StagePanelProps) {
  return (
    <div className="flex flex-col gap-3 min-w-0 p-4 border border-accent rounded-(--radius-control) bg-surface-high" aria-live="polite">
      <h3 className="text-[1.0625rem] font-semibold">
        {position}. {stage.titulo}
      </h3>
      {numbers.length === 0 ? (
        <p className={HINT}>Número: sem dado. O sistema ainda não tem como contar esta etapa.</p>
      ) : (
        <ul className="m-0 p-0 list-none flex flex-col gap-1">
          {numbers.map((n) => (
            <li key={n.rotulo} className="flex items-baseline gap-2">
              <strong className="font-mono text-[1.25rem] tabular-nums">{n.valor}</strong>
              <span className="text-muted text-[0.8125rem]">{n.rotulo}</span>
            </li>
          ))}
        </ul>
      )}
      {loss?.etapa === stage.id && (
        <p className="m-0 px-3 py-2 border border-warn rounded-(--radius-control) bg-warn-wash text-[0.875rem]" role="note">
          <strong>É aqui que mais se perde gente. </strong>
          {loss.texto}
        </p>
      )}
      <div>
        <span className={EYEBROW}>Próxima ação recomendada</span>
        <p className="font-semibold">{stage.acao}</p>
        <p className="text-muted text-[0.875rem]">
          <strong className="text-ink">Por quê:</strong> {stage.porque}
        </p>
      </div>
      <details>
        <summary className={SUMMARY}>Como medir</summary>
        <ul className="mt-2 mb-0 pl-5 list-disc text-[0.875rem] flex flex-col gap-1">
          {stage.comoMedir.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </details>
      {stage.atalhos.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {stage.atalhos.map((a) => (
            <Link key={a.href} className={btn('quiet', 'sm')} href={a.href}>
              {a.rotulo}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function MoneyField({ label, value, onChange }: MoneyFieldProps) {
  return (
    <label className={`${FIELD} flex-1 basis-40`}>
      <span className={LABEL}>{label}</span>
      <input className={FIELD_INPUT} inputMode="decimal" autoComplete="off" placeholder="R$" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

/** Conta só na tela: nada é guardado nem vai para prompt. */
function SaleRoom() {
  const [preco, setPreco] = useState('');
  const [custo, setCusto] = useState('');
  const [comissao, setComissao] = useState('');
  const room = saleRoom(preco, custo, comissao);

  return (
    <div className={BOX}>
      <h3 className={H3}>Quanto posso gastar por venda</h3>
      <div className="flex flex-wrap gap-3">
        <MoneyField label="Preço de venda" value={preco} onChange={setPreco} />
        <MoneyField label="Seu custo por venda" value={custo} onChange={setCusto} />
        <MoneyField label="Comissão, se houver" value={comissao} onChange={setComissao} />
      </div>
      <p role="status" className={room !== null && room <= 0 ? 'text-danger font-semibold' : 'font-semibold'}>
        {room === null
          ? 'Preencha o preço e o custo.'
          : room <= 0
            ? `Sem espaço para anúncio: cada venda fica em ${formatReais(room)} antes de anunciar.`
            : `Sobra ${formatReais(room)} por venda. É o teto de anúncio por venda: acima disso dá prejuízo.`}
      </p>
      <p className={HINT}>Não considera impostos, taxa de pagamento nem outros custos. Os valores não são guardados.</p>
    </div>
  );
}

/** O funil de quem vê até quem renova e indica, por canal de venda, com a ação recomendada em cada etapa. */
export default function SalesPath({ brief, empresa, redesDoPlano }: SalesPathProps) {
  const [canal, setCanal] = useState<SalesChannel>('site');
  const [picked, setPicked] = useState<AdNetwork | null>(null);
  const [stageId, setStageId] = useState<PathStageId>('ver');
  const [asked, setAsked] = useState(false);
  const [data, setData] = useState<PathData>({ links: null, leads: null, meta: null });
  const [metaNote, setMetaNote] = useState<string | null>(null);
  const [readingMeta, setReadingMeta] = useState(false);

  // Se uma leitura falhar, a etapa fica "sem dado"
  useEffect(() => {
    let alive = true;
    apiJson<{ linhas: ResultRow[] }>('/api/links/resultados', { cache: 'no-store' })
      .then((r) => alive && setData((d) => ({ ...d, links: r.linhas })))
      .catch(() => {});
    apiJson<{ leads: LeadView[] }>('/api/leads', { cache: 'no-store' })
      .then((r) => alive && setData((d) => ({ ...d, leads: r.leads })))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  /** A leitura da Meta é na hora e demora: só quando o dono pede. */
  async function readMeta() {
    setReadingMeta(true);
    setMetaNote(null);
    try {
      const report = await apiJson<AdsReport>('/api/anuncios?periodo=30d', { cache: 'no-store' });
      if (report.estado === 'ok' && report.totais) {
        const { totais } = report;
        setData((d) => ({ ...d, meta: totais }));
      } else setMetaNote(report.estado === 'ok' ? 'A Meta não tem anúncio nos últimos 30 dias.' : 'Não deu para ler a Meta. Veja Resultados > Anúncios.');
    } catch {
      setMetaNote('Não deu para ler a Meta agora.');
    } finally {
      setReadingMeta(false);
    }
  }

  const paid = PAID_CHANNELS.includes(canal);
  const redes: readonly AdNetwork[] = redesDoPlano.length ? redesDoPlano : AD_NETWORKS;
  const rede = picked && redes.includes(picked) ? picked : (redesDoPlano[0] ?? 'google');
  const stages = salesPath(canal, rede);
  const index = Math.max(0, stages.findIndex((s) => s.id === stageId));
  const numbers = stageNumbers(canal, rede, data);
  const loss = biggestLoss(numbers);
  const prompt = asked ? measurementPrompt({ canal, redes: redesDoPlano.length ? redesDoPlano : [rede], empresa, brief }) : null;

  return (
    <section id="caminho-da-venda" className={`${CARD} gap-4 scroll-mt-20 [overflow-wrap:anywhere]`} aria-label="Caminho da venda">
      <div>
        <h2 className="font-display text-[1.25rem] font-semibold">Caminho da venda</h2>
        <p className={HINT}>De quem vê até quem renova. Escolha onde a venda acontece e toque numa etapa.</p>
      </div>
      <p className="m-0 px-4 py-3 border border-accent rounded-(--radius-control) bg-accent-wash text-[0.9375rem] font-semibold">{SITE_RULE}</p>

      <div className="flex flex-col gap-1.5">
        <span className={EYEBROW}>Onde a venda acontece</span>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Canal de venda">
          {SALES_CHANNELS.map((c) => (
            <button key={c} type="button" className={btn(c === canal ? 'primary' : 'quiet', 'sm')} aria-pressed={c === canal} onClick={() => setCanal(c)}>
              {SALES_CHANNEL_LABEL[c]}
            </button>
          ))}
        </div>
        <p className="text-[0.875rem]">{CHANNEL_SUMMARY[canal]}</p>
      </div>

      {paid && (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Rede de anúncio">
          <span className={EYEBROW}>{redesDoPlano.length ? 'Rede do seu plano' : 'Rede'}</span>
          {redes.map((r) => (
            <button key={r} type="button" className={btn(r === rede ? 'primary' : 'quiet', 'sm')} aria-pressed={r === rede} onClick={() => setPicked(r)}>
              {networkLabel(r)}
            </button>
          ))}
          {rede === 'meta' && !data.meta && (
            <button type="button" className={btn('quiet', 'sm')} disabled={readingMeta} onClick={() => void readMeta()}>
              {readingMeta ? 'Lendo a Meta…' : 'Trazer números da Meta'}
            </button>
          )}
          {rede === 'meta' && metaNote && (
            <span className={HINT} role="status">
              {metaNote}
            </span>
          )}
        </div>
      )}

      <ol className="m-0 p-0 list-none flex flex-col items-center gap-1">
        {stages.map((s, i) => {
          const main = numbers[s.id][0];
          return (
            <li key={s.id} className="w-(--w) min-w-0 max-[640px]:w-full" style={{ '--w': `${100 - i * 10}%` } as CSSProperties}>
              <button
                type="button"
                className={`flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-3 border-[1.5px] rounded-(--radius-control) text-ink text-left cursor-pointer ${
                  i === index ? 'border-accent bg-accent-wash' : loss?.etapa === s.id ? 'border-warn bg-warn-wash' : 'border-line bg-surface-high hover:border-line-strong'
                } ${FOCUS_RING}`}
                aria-pressed={i === index}
                onClick={() => setStageId(s.id)}
              >
                <span className="min-w-0 flex-1 basis-48">
                  <span className="block font-semibold">
                    {i + 1}. {s.titulo}
                  </span>
                  <span className="block text-muted text-[0.8125rem]">{s.resumo}</span>
                </span>
                <span className="flex flex-none items-center gap-2">
                  {loss?.etapa === s.id && <span className={`${CHIP} bg-warn-wash text-warn-text`}>maior perda</span>}
                  <span className={main ? 'font-mono text-[1.25rem] font-semibold tabular-nums' : HINT}>{main ? main.valor : 'sem dado'}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {!loss && <p className={HINT}>Ainda não há números suficientes para dizer onde se perde gente.</p>}

      <StagePanel key={`${canal}-${rede}-${stages[index]!.id}`} stage={stages[index]!} position={index + 1} numbers={numbers[stages[index]!.id]} loss={loss} />

      <SaleRoom />

      <div className={BOX}>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className={H3}>Por onde começar</h3>
          <span className={`${CHIP} bg-warn-wash text-warn-text`}>recomendação geral</span>
        </div>
        <p className={HINT}>Vale para o ramo de certificado digital. Não são números da sua empresa.</p>
        <ol className="m-0 pl-5 list-decimal flex flex-col gap-1 text-[0.875rem]">
          {PRIORITIES.map((p) => (
            <li key={p.titulo}>
              <strong>{p.titulo}.</strong> <span className="text-muted">{p.motivo}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className={BOX}>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className={H3}>Ajuda na hora da compra, no site</h3>
          <span className={`${CHIP} bg-warn-wash text-warn-text`}>sugestão</span>
        </div>
        <ul className="m-0 pl-5 list-disc flex flex-col gap-1 text-[0.875rem]">
          {SITE_SUGGESTIONS.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
        <p className={HINT}>O site é externo: este sistema não altera nada nele. Leve a lista para quem cuida do site.</p>
      </div>

      <details className="pt-3 border-t border-line">
        <summary className={SUMMARY}>Instalar a marcação no site (para quem cuida do site)</summary>
        <div className="flex flex-col gap-3 mt-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className={`${HINT} flex-1 basis-60`}>Um pedido pronto para o seu agente de IA instalar e conferir a medição. Este sistema não mexe no seu site nem anuncia.</p>
            <button type="button" className={btn('quiet', 'sm')} onClick={() => setAsked(true)}>
              Gerar prompt de medição
            </button>
          </div>
          {prompt && (
            <>
              <div className="flex justify-end">
                <CopyButton key={prompt} text={prompt} label="o prompt de medição" />
              </div>
              <pre className="m-0 p-3.5 border border-line rounded-(--radius-control) bg-surface-high text-[0.8125rem] whitespace-pre-wrap [overflow-wrap:anywhere]">{prompt}</pre>
            </>
          )}
        </div>
      </details>
    </section>
  );
}
