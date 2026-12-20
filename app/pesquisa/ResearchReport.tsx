import Link from 'next/link';
import type { ReactNode } from 'react';
import { CARD, CHIP, HINT, btn } from '@/app/_agencia/ui';
import type { Competitor, ResearchPoint, ResearchSource, ResearchView } from '@/lib/research/types';
import { ideaPostHref } from '@/lib/research/view';
import PlaceInCalendar from '@/app/estrategia/PlaceInCalendar';
import { ideaDay, scriptFromResearchHref, strategyFromResearchHref } from '@/lib/handoff/planning';

const H2 = 'font-display text-[1.25rem] font-semibold';
const BOX = 'flex flex-col gap-2 min-w-0 p-3.5 border border-line rounded-(--radius-control) bg-surface-high';
const LINK = 'text-accent-text underline';
const EXTERNAL = { target: '_blank', rel: 'noopener noreferrer nofollow' } as const;

/** Os números que levam à fonte de cada item. */
function Refs({ ns, fontes }: { ns: number[]; fontes: ResearchSource[] }) {
  const found = ns.map((n) => fontes.find((f) => f.n === n)).filter((f): f is ResearchSource => !!f);
  if (found.length === 0) return <span className={HINT}>(sem fonte direta: leitura da IA)</span>;
  return (
    <span className="text-[0.8125rem]">
      {found.map((f) => (
        <a key={f.n} className={`${LINK} inline-block min-w-7 -my-1.5 px-1 py-1.5 text-center`} href={f.url} title={f.titulo} aria-label={`Fonte ${f.n}: ${f.titulo}`} {...EXTERNAL}>
          [{f.n}]
        </a>
      ))}
    </span>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={`${CARD} gap-3`} aria-label={title}>
      <h2 className={H2}>{title}</h2>
      {children}
    </section>
  );
}

function Points({ title, itens, fontes }: { title: string; itens: ResearchPoint[]; fontes: ResearchSource[] }) {
  if (itens.length === 0) return null;
  return (
    <Section title={title}>
      <ul className="flex flex-col gap-1.5 m-0 pl-5 list-disc text-[0.9375rem]">
        {itens.map((item, i) => (
          <li key={i}>
            {item.texto} <Refs ns={item.fontes} fontes={fontes} />
          </li>
        ))}
      </ul>
    </Section>
  );
}

function CompetitorCard({ c, fontes }: { c: Competitor; fontes: ResearchSource[] }) {
  const facts: [string, string][] = [
    ['O que oferecem', c.oferta],
    ['Preço publicado', c.preco ?? 'Não encontrado'],
    ['Pontos fortes', c.fortes.join('; ')],
    ['Pontos fracos', c.fracos.join('; ')],
    ['Como se divulgam', c.divulgacao]
  ];
  return (
    <article className={BOX}>
      <h3 className="text-[1rem] font-semibold">
        {c.nome} <Refs ns={c.fontes} fontes={fontes} />
      </h3>
      {c.site && (
        <a className={`${LINK} text-[0.875rem]`} href={c.site} {...EXTERNAL}>
          {c.site}
        </a>
      )}
      <dl className="flex flex-col gap-2 m-0 text-[0.875rem]">
        {facts.map(([term, value]) => (
          <div key={term}>
            <dt className="text-muted text-[0.75rem] font-semibold tracking-[0.06em] uppercase">{term}</dt>
            <dd className="m-0">{value || 'Sem informação'}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}

/** O relatório aberto. */
export default function ResearchReport({ pesquisa, onDelete }: { pesquisa: ResearchView; onDelete: () => void }) {
  const { fontes } = pesquisa;
  return (
    <div className="flex flex-col gap-4 min-w-0 [overflow-wrap:anywhere]">
      <section className={`${CARD} gap-3`} aria-label="Resumo">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h2 className={`${H2} min-w-0 flex-1 basis-60`}>{pesquisa.titulo}</h2>
          <button type="button" className={btn('danger', 'sm')} onClick={onDelete}>
            Excluir
          </button>
        </div>
        <p className="text-[0.9375rem] whitespace-pre-wrap">{pesquisa.resumo}</p>
        {pesquisa.avisos.length > 0 && (
          <div className="px-4 py-3 border border-warn rounded-(--radius-control) bg-warn-wash" role="note" aria-label="Avisos">
            <ul className="m-0 pl-5 list-disc text-[0.875rem]">
              {pesquisa.avisos.map((aviso, i) => (
                <li key={i}>{aviso}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <Points title="Panorama do mercado" itens={pesquisa.panorama} fontes={fontes} />

      {pesquisa.concorrentes.length > 0 && (
        <Section title="Concorrentes">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 min-[800px]:grid-cols-2">
            {pesquisa.concorrentes.map((c, i) => (
              <CompetitorCard key={i} c={c} fontes={fontes} />
            ))}
          </div>
        </Section>
      )}

      <Points title="Oportunidades" itens={pesquisa.oportunidades} fontes={fontes} />
      <Points title="Ameaças" itens={pesquisa.ameacas} fontes={fontes} />

      {pesquisa.palavrasChave.length > 0 && (
        <Section title="Palavras-chave">
          <p className={HINT}>Termos para usar em posts, anúncios e no site. O volume de buscas não é informado.</p>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 min-[800px]:grid-cols-2">
            {pesquisa.palavrasChave.map((k, i) => (
              <div key={i} className={BOX}>
                <h3 className="text-[0.9375rem] font-semibold">
                  {k.termo} <Refs ns={k.fontes} fontes={fontes} />
                </h3>
                {k.intencao && <p className="text-[0.875rem]">{k.intencao}</p>}
                {k.uso && <p className="text-muted text-[0.8125rem]">{k.uso}</p>}
              </div>
            ))}
          </div>
        </Section>
      )}

      {pesquisa.ideias.length > 0 && (
        <Section title="Ideias de ações e de conteúdo">
          {pesquisa.ideias.map((idea, i) => (
            <div key={i} className={BOX}>
              <span className={`${CHIP} self-start bg-accent-wash`}>{idea.tipo === 'acao' ? 'Ação' : 'Conteúdo'}</span>
              <h3 className="text-[0.9375rem] font-semibold">{idea.titulo}</h3>
              {idea.descricao && <p className="text-[0.875rem]">{idea.descricao}</p>}
              <div className="flex flex-wrap items-start gap-2">
                <Link className={btn('quiet', 'sm')} href={ideaPostHref(idea)}>
                  Criar post
                </Link>
                <PlaceInCalendar draft={ideaDay(idea)} />
              </div>
            </div>
          ))}
        </Section>
      )}

      <Section title="Próximo passo">
        <div className="flex flex-wrap gap-2">
          <Link className={btn('primary', 'sm')} href={strategyFromResearchHref(pesquisa.pedido.pergunta, pesquisa.resumo)}>
            Montar estratégia com esta pesquisa
          </Link>
          <Link className={btn('quiet', 'sm')} href={scriptFromResearchHref(pesquisa.pedido.pergunta, pesquisa.resumo)}>
            Fazer roteiro com esta pesquisa
          </Link>
        </div>
        <p className={HINT}>O pedido e um resumo vão preenchidos, sem preços nem descontos de outras empresas. Você confere antes de gerar.</p>
      </Section>

      <Section title="Fontes">
        <ol className="flex flex-col gap-1.5 m-0 p-0 list-none text-[0.875rem]">
          {fontes.map((f) => (
            <li key={f.n}>
              [{f.n}]{' '}
              <a className={LINK} href={f.url} {...EXTERNAL}>
                {f.titulo}
              </a>
            </li>
          ))}
        </ol>
      </Section>
    </div>
  );
}
