'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAccountData } from '@/hooks/use-account-data';
import type { Product } from '@/lib/products/chat';
import { useEffect, useState, type FormEvent } from 'react';
import SavedList from '@/components/ui/SavedList';
import { CARD, FIELD, FIELD_INPUT, HINT, btn } from '@/styles/agencia';
import { isRunning, parseCampaignRequest, REQUEST_LIMIT } from '@/lib/campaign/sequence';
import { campaignHref, CAMPAIGN_PATH } from '@/lib/campaign/steps';
import { deleteCampaignRecord, listCampaigns } from '@/lib/saved/client';
import type { CampaignRecord } from '@/lib/saved/types';
import { forgetCampaign, openCampaign, startCampaign, useCampaign, useSaveState } from '@/screens/Campanha/campaign-store';
import type { AskStepProps } from './types';

/** Tudo o que já foi salvo continua à mão, sem precisar de uma campanha. */
const SAVED = [
  { label: 'Pesquisas', href: campaignHref({ passo: 'plano', parte: 'pesquisa' }) },
  { label: 'Estratégias', href: campaignHref({ passo: 'plano', parte: 'estrategia' }) },
  { label: 'Funis', href: campaignHref({ passo: 'plano', parte: 'funil' }) },
  { label: 'Cálculos de anúncio', href: campaignHref({ passo: 'plano', parte: 'anuncio' }) },
  { label: 'Pipelines', href: campaignHref({ passo: 'acompanhar' }) }
];

/** Passo 1: uma frase. As campanhas salvas abrem direto no Plano. */
export default function AskStep({ onChange }: AskStepProps) {
  const router = useRouter();
  const campaign = useCampaign();
  const [text, setText] = useState('');
  const [research, setResearch] = useState(false);
  const [invalid, setInvalid] = useState<string | null>(null);
  const busy = campaign !== null && isRunning(campaign);
  const save = useSaveState();
  const [list, setList] = useState<CampaignRecord[]>([]);
  const [listError, setListError] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { state: catalog } = useAccountData<{ produtos: Product[] }>('/api/produtos');
  const products = catalog.status === 'ok' ? catalog.data.produtos : [];

  useEffect(() => {
    let active = true;
    listCampaigns().then(
      (r) => {
        if (!active) return;
        setList(r.campanhas);
        setUnavailable(!r.disponivel);
        setListError(null);
      },
      (err: Error) => active && setListError(err.message)
    );
    return () => {
      active = false;
    };
  }, [save.revisao, attempt]);

  async function remove(id: string) {
    await deleteCampaignRecord(id);
    forgetCampaign(id);
    setList((items) => items.filter((i) => i.id !== id));
  }

  async function open(id: string) {
    try {
      const strategyId = await openCampaign(id);
      onChange();
      // O endereço pode ter mudado durante a espera: só leva ao Plano quem continua aqui
      if (window.location.pathname === CAMPAIGN_PATH) router.push(campaignHref({ passo: 'plano', id: strategyId }));
    } catch (err) {
      setListError(err instanceof Error ? err.message : 'Não foi possível abrir a campanha.');
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const result = parseCampaignRequest(text);
    if (!result.ok) {
      setInvalid(result.error);
      return;
    }
    startCampaign(result.pedido, research);
    onChange();
    router.push(campaignHref({ passo: 'plano' }));
  }

  return (
    <>
      <form className={`${CARD} gap-3 max-w-[52rem]`} onSubmit={submit} noValidate>
        <div className={FIELD}>
          <label className="font-semibold" htmlFor="ca-pedido">
            O que você quer vender?
          </label>
          <textarea
            id="ca-pedido"
            className={`${FIELD_INPUT} min-h-24 resize-y`}
            maxLength={REQUEST_LIMIT}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setInvalid(null);
            }}
            placeholder="Ex.: quero vender mais renovação este mês"
          />
        </div>
        {products.length > 0 && (
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Seus produtos">
            <span className={HINT}>Ou escolha um produto:</span>
            {products.map((p) => (
              <button
                key={p.id}
                type="button"
                className={btn('quiet', 'sm')}
                onClick={() => {
                  setText(`Quero vender mais ${p.nome} pelo site`.slice(0, REQUEST_LIMIT));
                  setInvalid(null);
                }}
              >
                {p.nome}
              </button>
            ))}
          </div>
        )}
        <label className="flex items-start gap-2.5 min-h-11 py-1.5 text-[0.875rem] cursor-pointer">
          <input type="checkbox" className="size-5 flex-none accent-(--accent)" checked={research} onChange={(e) => setResearch(e.target.checked)} />
          <span>Incluir pesquisa de mercado (busca na web, tem custo extra e demora mais)</span>
        </label>
        {invalid && (
          <p className="m-0 text-danger text-[0.875rem]" role="alert">
            {invalid}
          </p>
        )}
        <div>
          <button type="submit" className={btn('primary')} disabled={busy}>
            {busy ? 'Montando a campanha…' : 'Montar campanha'}
          </button>
        </div>
        <p className={HINT}>Monta a estratégia e um roteiro de vídeo. Cada etapa usa IA, conta no teto de gasto e cada clique cria resultados novos.</p>
      </form>

      {unavailable && <p className={HINT}>As campanhas ainda não podem ser salvas neste servidor (falta atualizar o banco).</p>}
      {listError && (
        <div className="flex flex-col items-start gap-2 text-danger text-[0.875rem]" role="alert">
          <p className="m-0">{listError}</p>
          <button type="button" className={btn('quiet', 'sm')} onClick={() => setAttempt((n) => n + 1)}>
            Tentar de novo
          </button>
        </div>
      )}
      <SavedList
        title="Campanhas salvas"
        warning="o resumo será excluído. A pesquisa, a estratégia, o roteiro e as artes continuam salvos."
        items={list.map((c) => ({ id: c.id, titulo: c.pedido, createdAt: c.createdAt }))}
        openId={campaign ? save.id : null}
        disabled={busy}
        onOpen={(id) => void open(id)}
        onDelete={remove}
      />

      <nav className="flex flex-wrap items-center gap-2" aria-label="O que já está salvo">
        <span className={HINT}>Abrir o que já está salvo:</span>
        {SAVED.map((item) => (
          <Link key={item.label} className={btn('quiet', 'sm')} href={item.href}>
            {item.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
