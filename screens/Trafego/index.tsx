'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { campaignHref } from '@/lib/campaign/steps';
import SavedList from '@/components/ui/SavedList';
import CopyButton from '@/components/ui/CopyButton';
import { CARD, EYEBROW, FIELD, FIELD_INPUT, HINT, LABEL, btn } from '@/styles/agencia';
import { readPrefill } from '@/lib/handoff/planning';
import { usePrefill } from '@/hooks/use-prefill';
import { deleteTrafficPlan, getTrafficPlan, listTrafficPlans } from '@/lib/saved/client';
import type { TrafficListItem } from '@/lib/saved/types';
import { parseTrafficBrief } from '@/lib/traffic/brief';
import { DEFAULT_ASSUMPTIONS, estimate, estimateRows, parseNumber, type Assumptions } from '@/lib/traffic/calc';
import { createTrafficPlan } from '@/lib/traffic/client';
import { adText, planText } from '@/lib/traffic/text';
import { TRAFFIC_LIMITS, type TrafficBrief, type TrafficResult } from '@/lib/traffic/types';
import type { ListProps } from './types';

const H2 = 'font-display text-[1.25rem] font-semibold';
const H3 = 'text-[0.9375rem] font-semibold';

const FIELDS = [
  { key: 'anunciar', label: 'O que você quer anunciar?', placeholder: 'Ex.: certificado digital A1', max: TRAFFIC_LIMITS.anunciar },
  { key: 'verba', label: 'Verba por mês (R$)', placeholder: '600', max: 15, decimal: true },
  { key: 'preco', label: 'Preço de venda (R$)', placeholder: '150', max: 15, decimal: true },
  { key: 'margem', label: 'Margem de lucro em % (opcional)', placeholder: '40', max: 6, decimal: true },
  { key: 'regiao', label: 'Região', placeholder: 'Ex.: Campinas e região', max: TRAFFIC_LIMITS.regiao }
] as const;

const ASSUMPTION_FIELDS = [
  { key: 'cpc', label: 'Custo por clique (R$)' },
  { key: 'taxaContato', label: 'Cliques que viram contato (%)' },
  { key: 'taxaVenda', label: 'Contatos que compram (%)' }
] as const;

function List({ title, items, ordered }: ListProps) {
  if (!items.length) return null;
  const Tag = ordered ? 'ol' : 'ul';
  return (
    <section className={`${CARD} gap-2`}>
      <h3 className={H3}>{title}</h3>
      <Tag className={`${ordered ? 'list-decimal' : 'list-disc'} pl-5 flex flex-col gap-1 text-[0.875rem]`}>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </Tag>
    </section>
  );
}

export default function TrafficPanel() {
  const estrategia = useSearchParams().get('estrategia') ?? '';
  const [form, setForm] = useState({ anunciar: '', verba: '', preco: '', margem: '', regiao: '' });
  const [rates, setRates] = useState(() => ({
    cpc: DEFAULT_ASSUMPTIONS.cpc.toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
    taxaContato: String(DEFAULT_ASSUMPTIONS.taxaContato),
    taxaVenda: String(DEFAULT_ASSUMPTIONS.taxaVenda)
  }));
  const [result, setResult] = useState<{ brief: TrafficBrief; data: TrafficResult } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [saved, setSaved] = useState<TrafficListItem[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [unsaved, setUnsaved] = useState(false);
  const [revision, setRevision] = useState(0);
  const [opening, setOpening] = useState(false);
  const [listFailed, setListFailed] = useState(false);

  useEffect(() => {
    let active = true;
    listTrafficPlans().then(
      (r) => {
        if (!active) return;
        setSaved(r.planos);
        setListFailed(false);
      },
      // Sem a lista a tela continua servindo para montar planos
      () => active && setListFailed(true)
    );
    return () => {
      active = false;
    };
  }, [revision]);

  async function open(id: string) {
    setError(null);
    setOpening(true);
    try {
      const { brief, data, taxas } = await getTrafficPlan(id);
      const typed = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2, useGrouping: false });
      setForm({ anunciar: brief.anunciar, verba: typed(brief.verba), preco: typed(brief.preco), margem: brief.margem === undefined ? '' : typed(brief.margem), regiao: brief.regiao });
      if (taxas) setRates(taxas);
      setResult({ brief, data });
      setOpenId(id);
      setUnsaved(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível abrir o plano.');
    } finally {
      setOpening(false);
    }
  }

  async function remove(id: string) {
    await deleteTrafficPlan(id);
    setSaved((items) => items.filter((i) => i.id !== id));
    if (openId === id) {
      setOpenId(null);
      setResult(null);
    }
  }

  // Vindo da Estratégia, o que ela já sabe chega preenchido; o plano só sai com o clique
  usePrefill(
    (params) => readPrefill(params, { anunciar: TRAFFIC_LIMITS.anunciar, verba: 15, preco: 15 }),
    (values) => setForm((f) => ({ ...f, ...values }))
  );

  // A calculadora usa o que está digitado agora, sem esperar o plano
  const assumptions: Assumptions = { cpc: parseNumber(rates.cpc) ?? 0, taxaContato: parseNumber(rates.taxaContato) ?? 0, taxaVenda: parseNumber(rates.taxaVenda) ?? 0 };
  const margem = form.margem.trim() ? (parseNumber(form.margem) ?? 0) : undefined;
  const numbers = estimate({ verba: parseNumber(form.verba) ?? 0, preco: parseNumber(form.preco) ?? 0, margem }, assumptions);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    try {
      const brief = parseTrafficBrief(form);
      setBusy(true);
      const { id, ...data } = await createTrafficPlan(brief, rates);
      setResult({ brief, data });
      setOpenId(id ?? null);
      setUnsaved(!id);
      setRevision((n) => n + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível montar o plano.');
    } finally {
      setBusy(false);
    }
  }

  const fullText = () => planText(result!.brief, result!.data.plano, numbers ? { estimate: numbers, assumptions } : null);

  function download() {
    const url = URL.createObjectURL(new Blob([fullText()], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'plano-de-trafego.txt';
    link.click();
    URL.revokeObjectURL(url);
  }

  const plan = result?.data.plano;

  return (
    <div className="flex flex-col gap-4 min-w-0">
      <p className={HINT}>
        Quer saber onde anunciar (Google Ads ou Meta Ads), para quem, e receber o prompt para o seu agente de IA? Isso fica no{' '}
        <Link className="text-accent-text underline" href={campaignHref({ passo: 'plano', id: estrategia })}>
          Plano de anúncios, dentro da Estratégia
        </Link>
        .
      </p>

      <div className="grid gap-4 items-start lg:grid-cols-2">
        <form className={`${CARD} gap-4`} onSubmit={(e) => void submit(e)} noValidate aria-busy={busy}>
          {FIELDS.map((f) => (
            <label key={f.key} className={FIELD}>
              <span className={LABEL}>{f.label}</span>
              <input
                className={FIELD_INPUT}
                inputMode={'decimal' in f ? 'decimal' : undefined}
                maxLength={f.max}
                placeholder={f.placeholder}
                value={form[f.key]}
                onChange={(e) => setForm((v) => ({ ...v, [f.key]: e.target.value }))}
              />
            </label>
          ))}
          {error && (
            <p className="px-4 py-3 border border-danger rounded-(--radius-control) bg-danger-wash text-[0.875rem]" role="alert">
              {error}
            </p>
          )}
          <div>
            <button type="submit" className={btn('primary')} disabled={busy}>
              {busy ? 'Montando o plano…' : 'Montar plano'}
            </button>
          </div>
        </form>

        <section className={`${CARD} gap-4`} aria-label="Calculadora">
          <h2 className={H2}>Calculadora</h2>
          <p className={HINT}>As três taxas abaixo são suposições, não dados de mercado. Troque pelos seus números quando tiver.</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {ASSUMPTION_FIELDS.map((f) => (
              <label key={f.key} className={FIELD}>
                <span className={LABEL}>{f.label}</span>
                <input className={FIELD_INPUT} inputMode="decimal" maxLength={8} value={rates[f.key]} onChange={(e) => setRates((v) => ({ ...v, [f.key]: e.target.value }))} />
              </label>
            ))}
          </div>
          {numbers ? (
            <dl className="flex flex-col text-[0.875rem]">
              {estimateRows(numbers, margem).map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 py-1.5 border-b border-line">
                  <dt className="text-muted">{label}</dt>
                  <dd className="font-semibold text-right">{value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className={HINT}>Preencha a verba e o preço (e confira as taxas) para ver as contas.</p>
          )}
        </section>
      </div>

      {listFailed && (
        <div className="flex flex-col items-start gap-2 text-danger text-[0.875rem]" role="alert">
          <p>Não foi possível ler os planos salvos.</p>
          <button type="button" className={btn('quiet', 'sm')} onClick={() => setRevision((n) => n + 1)}>
            Tentar de novo
          </button>
        </div>
      )}
      <SavedList
        title="Planos salvos"
        warning="o plano será excluído de vez. Não dá para desfazer."
        items={saved}
        openId={openId}
        disabled={busy || opening}
        onOpen={(id) => void open(id)}
        onDelete={remove}
      />

      {plan && !busy && (
        <div className="flex flex-col gap-4" aria-live="polite">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className={`${H2} mr-auto`}>Plano do anúncio</h2>
            <CopyButton text={fullText()} label="o plano inteiro" />
            <button type="button" className={btn('quiet', 'sm')} onClick={download}>
              Baixar .txt
            </button>
          </div>
          {unsaved && (
            <p className={HINT} role="status">
              Este plano não ficou salvo: copie ou baixe antes de sair.
            </p>
          )}
          <List title="Avisos" items={plan.avisos} />
          <section className={`${CARD} gap-2`}>
            <h3 className={H3}>Objetivo da campanha</h3>
            <p className="text-[0.875rem]">{plan.objetivo}</p>
          </section>
          <List title="Públicos" items={plan.publicos.map((p) => `${p.nome}: ${p.descricao}`)} />
          <div className="grid gap-4 lg:grid-cols-3">
            {plan.anuncios.map((ad, i) => (
              <section key={i} className={`${CARD} gap-2 text-[0.875rem]`}>
                <span className={EYEBROW}>Variação {i + 1}</span>
                <h3 className={H3}>{ad.titulo}</h3>
                <p>{ad.texto}</p>
                <p>
                  <strong>Chamada:</strong> {ad.chamada}
                </p>
                <p className="text-muted">
                  <strong>Ideia de arte:</strong> {ad.arte}
                </p>
                <div>
                  <CopyButton text={adText(ad)} label={`a variação ${i + 1}`} />
                </div>
              </section>
            ))}
          </div>
          <List title="Divisão da verba" items={plan.divisao.map((d) => `${d.percentual}% em ${d.item}: ${d.motivo}`)} />
          <List title="O que acompanhar" items={plan.acompanhar} />
          <List title="Passo a passo no Gerenciador de Anúncios da Meta" items={plan.passos} ordered />
        </div>
      )}
    </div>
  );
}
