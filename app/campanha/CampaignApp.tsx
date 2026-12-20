'use client';

import PageHeader from '@/components/PageHeader';
import Link from 'next/link';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import SavedList from '@/app/_agencia/SavedList';
import { CARD, CHIP, FIELD, FIELD_INPUT, HINT, PAGE, btn } from '@/app/_agencia/ui';
import { TOUCH } from '@/app/estrategia/touch';
import LayerArt from '@/app/estrategia/LayerArt';
import PlaceInCalendar from '@/app/estrategia/PlaceInCalendar';
import { funnelHref, layerDay, scriptDay, trafficHref } from '@/lib/handoff/planning';
import { isRunning, parseCampaignRequest, REQUEST_LIMIT, type StepId, type StepState } from '@/lib/campaign/sequence';
import { deleteCampaignRecord, listCampaigns } from '@/lib/saved/client';
import type { CampaignRecord } from '@/lib/saved/types';
import type { StrategyView } from '@/lib/strategy/types';
import { forgetCampaign, openCampaign, retryStep, startCampaign, useCampaign, useSaveState } from './campaign-store';

const H2 = 'font-display text-[1.25rem] font-semibold';
const WARN = `${CHIP} self-start bg-warn-wash text-warn-text`;

const STATUS_LABEL = { pulado: 'Não pedida', pendente: 'Na fila', rodando: 'Em andamento…', feito: 'Pronta', erro: 'Falhou' } as const;

const STEPS: Record<StepId, { title: string; path: string }> = {
  pesquisa: { title: 'Pesquisa de mercado', path: '/pesquisa' },
  estrategia: { title: 'Estratégia', path: '/estrategia' },
  roteiro: { title: 'Roteiro de vídeo', path: '/roteiros' }
};

/** Uma etapa: o andamento, o erro com "tentar de novo" ou o resultado com o link para abrir. */
function StepCard<T extends { id: string }>({ id, state, busy, children }: { id: StepId; state: StepState<T>; busy: boolean; children: (value: T) => ReactNode }) {
  const { title, path } = STEPS[id];
  return (
    <li className={`${CARD} gap-2`} aria-busy={state.status === 'rodando'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className={H2}>{title}</h2>
        <span className={HINT} role="status">
          {STATUS_LABEL[state.status]}
        </span>
      </div>
      {state.status === 'erro' && (
        <>
          <p className="m-0 text-danger text-[0.875rem]" role="alert">
            {state.message}
          </p>
          <div>
            <button type="button" className={btn('primary', 'sm')} disabled={busy} onClick={() => retryStep(id)}>
              Tentar de novo
            </button>
          </div>
          {busy && <p className={HINT}>Dá para tentar de novo quando as outras etapas terminarem.</p>}
        </>
      )}
      {state.status === 'feito' && (
        <>
          {children(state.value)}
          <div>
            <Link className={btn('quiet', 'sm')} href={`${path}?id=${encodeURIComponent(state.value.id)}`}>
              Abrir {title.toLowerCase()}
            </Link>
          </div>
        </>
      )}
    </li>
  );
}

/** Da estratégia pronta para a produção: cada camada vira um dia, e o funil e o anúncio saem preenchidos. */
function Production({ estrategia }: { estrategia: StrategyView }) {
  const ad = estrategia.camadas.find((layer) => layer.anuncio) ?? estrategia.camadas[0];
  return (
    <section className={`${CARD} gap-3`} aria-label="Levar para a produção">
      <h2 className={H2}>Levar para a produção</h2>
      <ul className="flex flex-col gap-2.5 m-0 p-0 list-none">
        {estrategia.camadas.map((layer, i) => (
          <li key={i} className="flex flex-col items-start gap-1.5">
            <span className="text-[0.9375rem] font-semibold">{layer.nome}</span>
            <PlaceInCalendar draft={layerDay(estrategia, layer)} />
          </li>
        ))}
      </ul>
      {ad && (
        <div className="flex flex-wrap gap-2">
          <Link className={btn('quiet', 'sm')} href={funnelHref(estrategia)}>
            Montar funil
          </Link>
          <Link className={btn('quiet', 'sm')} href={trafficHref(estrategia, ad)}>
            Planejar anúncio
          </Link>
        </div>
      )}
    </section>
  );
}

/** Arte e legenda das camadas de anúncio. Só gera quando o dono clica. */
function Ads({ estrategia }: { estrategia: StrategyView }) {
  const ads = estrategia.camadas.map((layer, i) => ({ layer, position: i + 1 })).filter(({ layer }) => layer.anuncio);
  if (ads.length === 0) return <p className={HINT}>A estratégia não trouxe camada de anúncio. Abra a estratégia para gerar arte de qualquer camada.</p>;
  return (
    <>
      {ads.map(({ layer, position }) => (
        <section key={`${estrategia.id}:${position}`} className={`${CARD} gap-3`} aria-label={`Arte do anúncio: ${layer.nome}`}>
          <h2 className={H2}>Arte do anúncio: {layer.nome}</h2>
          <p className={HINT}>Verba e público do anúncio são estimativas. Gerar a arte é opcional e tem custo.</p>
          <LayerArt estrategia={estrategia} layer={layer} position={position} />
        </section>
      ))}
    </>
  );
}

export default function CampaignApp() {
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

  function submit(e: FormEvent) {
    e.preventDefault();
    const result = parseCampaignRequest(text);
    if (!result.ok) {
      setInvalid(result.error);
      return;
    }
    startCampaign(result.pedido, research);
  }

  return (
    <main className={`${PAGE} ${TOUCH}`}>
      <PageHeader href="/campanha" description="Um pedido vira estratégia e roteiro de vídeo (e, se você marcar, pesquisa de mercado). Nada é publicado nem enviado: você revisa e aprova." />

      <form className={`${CARD} gap-3 max-w-[52rem]`} onSubmit={submit} noValidate>
        <div className={FIELD}>
          <label className="font-semibold" htmlFor="ca-pedido">
            O que você quer conseguir?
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
        <p className={HINT}>Cada etapa usa IA e conta no teto de gasto. Cada clique cria resultados novos.</p>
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
        warning="o resumo será excluído. A pesquisa, a estratégia, o roteiro e as artes continuam nas telas deles."
        items={list.map((c) => ({ id: c.id, titulo: c.pedido, createdAt: c.createdAt }))}
        openId={campaign ? save.id : null}
        disabled={busy}
        onOpen={(id) => void openCampaign(id).catch((err: Error) => setListError(err.message))}
        onDelete={remove}
      />

      {campaign && (
        <section className="flex flex-col gap-4 min-w-0 [overflow-wrap:anywhere]" aria-label="Andamento da campanha">
          <p className="m-0 font-semibold">Pedido: {campaign.pedido}</p>
          <p className={HINT}>
            Cada etapa pronta já fica salva na própria tela (Pesquisa, Estratégia e Roteiros).{' '}
            {save.falhou ? 'Não foi possível salvar este resumo: ele some ao recarregar a página.' : 'Este resumo fica em Campanhas salvas.'}
          </p>
          <ol className="flex flex-col gap-4 m-0 p-0 list-none">
            {campaign.steps.pesquisa.status !== 'pulado' && (
              <StepCard id="pesquisa" state={campaign.steps.pesquisa} busy={busy}>
                {(pesquisa) => (
                  <>
                    <p className="m-0 font-semibold">{pesquisa.titulo}</p>
                    <p className="m-0 text-[0.9375rem] whitespace-pre-wrap">{pesquisa.resumo}</p>
                  </>
                )}
              </StepCard>
            )}
            <StepCard id="estrategia" state={campaign.steps.estrategia} busy={busy}>
              {(estrategia) => (
                <>
                  <p className="m-0 font-semibold">{estrategia.titulo}</p>
                  <p className="m-0 text-[0.9375rem]">{estrategia.resumo}</p>
                  {estrategia.origem === 'modelo' && <span className={WARN}>Plano padrão: a IA falhou</span>}
                </>
              )}
            </StepCard>
            <StepCard id="roteiro" state={campaign.steps.roteiro} busy={busy}>
              {(roteiro) => (
                <>
                  <p className="m-0 font-semibold">{roteiro.titulo}</p>
                  {roteiro.origem === 'modelo' && <span className={WARN}>Roteiro padrão: a IA falhou</span>}
                  <PlaceInCalendar key={roteiro.id} draft={scriptDay(roteiro)} />
                </>
              )}
            </StepCard>
          </ol>
          {campaign.steps.estrategia.status === 'feito' && <Production key={campaign.steps.estrategia.value.id} estrategia={campaign.steps.estrategia.value} />}
          {campaign.steps.estrategia.status === 'feito' && <Ads estrategia={campaign.steps.estrategia.value} />}
        </section>
      )}
    </main>
  );
}
