import Link from 'next/link';
import type { ReactNode } from 'react';
import { CARD, EYEBROW, HINT, btn } from '@/styles/agencia';
import type { StrategyLayer, StrategyView } from '@/lib/strategy/types';
import { LAYER_KIND_LABEL, layerPostHref } from '@/lib/strategy/view';
import { funnelHref, intentOf, layerDay, scriptHref, trafficHref } from '@/lib/handoff/planning';
import CopyButton from '@/components/ui/CopyButton';
import LayerArt from '@/components/ui/LayerArt';
import PlaceInCalendar from '@/components/ui/PlaceInCalendar';

const H3 = 'text-[1rem] font-semibold';
const DT = 'text-muted text-[0.75rem] font-semibold tracking-[0.06em] uppercase';
const DD = 'm-0 mt-0.5 text-[0.9375rem]';
const BOX = 'flex flex-col gap-2 min-w-0 p-3.5 border border-line rounded-(--radius-control) bg-surface-high';
const TEXT = 'text-[0.875rem] whitespace-pre-wrap [overflow-wrap:anywhere]';

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="min-w-0 [overflow-wrap:anywhere]">
      <dt className={DT}>{term}</dt>
      <dd className={DD}>{children || 'Sem informação'}</dd>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2 min-w-0" aria-label={title}>
      <h3 className={H3}>{title}</h3>
      {children}
    </section>
  );
}

/** Tudo da camada escolhida no funil. */
export default function LayerDetail({ estrategia, layer, position }: { estrategia: StrategyView; layer: StrategyLayer; position: number }) {
  const { anuncio } = layer;
  return (
    <article className={`${CARD} gap-5`} aria-label={`Camada ${position}: ${layer.nome}`}>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <span className={EYEBROW}>
            Camada {position} de {estrategia.camadas.length} · {LAYER_KIND_LABEL[layer.tipo] ?? layer.tipo}
          </span>
          <h2 className="mt-1 font-display text-[1.25rem] font-semibold [overflow-wrap:anywhere]">{layer.nome}</h2>
        </div>
        <Link className={btn('primary', 'sm')} href={layerPostHref({ briefing: { intencao: intentOf(estrategia.briefing.intencao) } }, layer)}>
          Criar post com este tema
        </Link>
      </header>

      <dl className="grid grid-cols-[minmax(0,1fr)] gap-3.5 m-0 min-[640px]:grid-cols-2">
        <Fact term="Público">{layer.publico}</Fact>
        <Fact term="Canal">{layer.canal}</Fact>
        <Fact term="O que fazer">{layer.acao}</Fact>
        <Fact term="Quando avança">{layer.avanca}</Fact>
        <Fact term="Métrica">{layer.metrica}</Fact>
      </dl>

      {layer.entregas.length > 0 && (
        <Section title="O que a IA entrega">
          <ul className="flex flex-col gap-1 m-0 pl-5 list-disc text-[0.875rem]">
            {layer.entregas.map((item, i) => (
              <li key={i} className="[overflow-wrap:anywhere]">{item}</li>
            ))}
          </ul>
        </Section>
      )}

      {anuncio && (
        <Section title="Anúncio sugerido">
          <p className="px-3.5 py-2.5 border border-warn rounded-(--radius-control) bg-warn-wash text-[0.8125rem]" role="note">
            Verba e público são estimativas, sem garantia de resultado. Nada é anunciado sozinho: confira antes de investir.
          </p>
          <div className={BOX}>
            <dl className="flex flex-col gap-3 m-0">
              <Fact term="Conteúdo">{anuncio.conteudo}</Fact>
              <Fact term="Legenda">{anuncio.legenda && <span className="whitespace-pre-wrap">{anuncio.legenda}</span>}</Fact>
              <Fact term="Público do anúncio">{anuncio.publico}</Fact>
              <Fact term="Verba (estimativa)">{anuncio.verba}</Fact>
            </dl>
            {anuncio.legenda && (
              <div>
                <CopyButton text={anuncio.legenda} label="a legenda do anúncio" />
              </div>
            )}
          </div>
        </Section>
      )}

      {anuncio ? (
        <Section title="Arte e legenda">
          <LayerArt estrategia={estrategia} layer={layer} position={position} />
        </Section>
      ) : (
        <details className="min-w-0">
          <summary className="cursor-pointer text-[0.875rem] font-semibold">Arte e legenda para esta camada (opcional)</summary>
          <div className="mt-2 flex flex-col gap-2 min-w-0">
            <LayerArt estrategia={estrategia} layer={layer} position={position} />
          </div>
        </details>
      )}

      {layer.mensagens.length > 0 && (
        <Section title="Mensagens prontas">
          {layer.mensagens.map((m, i) => (
            <div key={i} className={BOX}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-[0.875rem] font-semibold [overflow-wrap:anywhere]">{m.titulo}</h4>
                <CopyButton text={m.texto} label={`a mensagem ${m.titulo}`} />
              </div>
              <p className={TEXT}>{m.texto}</p>
            </div>
          ))}
        </Section>
      )}

      {layer.objecoes.length > 0 && (
        <Section title="Objeções e respostas">
          {layer.objecoes.map((o, i) => (
            <div key={i} className={BOX}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-[0.875rem] font-semibold [overflow-wrap:anywhere]">{o.objecao}</h4>
                <CopyButton text={o.resposta} label={`a resposta para ${o.objecao}`} />
              </div>
              <p className={TEXT}>{o.resposta}</p>
            </div>
          ))}
        </Section>
      )}

      {layer.formulario.length > 0 && (
        <Section title="Campos do formulário">
          <ul className="flex flex-wrap gap-1.5 m-0 p-0 list-none">
            {layer.formulario.map((campo, i) => (
              <li key={i} className="px-3 py-1.5 border border-line rounded-full bg-surface-high text-[0.8125rem]">{campo}</li>
            ))}
          </ul>
          <p className={HINT}>Peça só o necessário para atender a pessoa.</p>
        </Section>
      )}

      <Section title="Próximo passo">
        <div className="flex flex-wrap items-start gap-2">
          <PlaceInCalendar draft={layerDay(estrategia, layer)} />
          <Link className={btn('quiet', 'sm')} href={trafficHref(estrategia, layer)}>
            Planejar anúncio
          </Link>
          <Link className={btn('quiet', 'sm')} href={scriptHref(estrategia, layer)}>
            Fazer roteiro
          </Link>
          <Link className={btn('quiet', 'sm')} href={funnelHref(estrategia)}>
            Montar funil
          </Link>
        </div>
        <p className={HINT}>Cada botão leva os dados preenchidos; lá, você confere e decide se gera.</p>
      </Section>
    </article>
  );
}
