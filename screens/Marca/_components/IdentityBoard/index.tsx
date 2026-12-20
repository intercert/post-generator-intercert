'use client';

import { CARD, HINT, PN_EYEBROW } from '@/styles/conta';
import { HIGHLIGHT_LABELS, LAYOUT_LABELS, LOGO_POSITION_LABELS, MOTIF_LABELS } from '@/lib/brand';
import { SAMPLE_KINDS, SAMPLE_KIND_LABELS } from '@/lib/samples';
import BoardPattern from '../BoardPattern';
import SamplePreview from '../SamplePreview';
import { parsePalette } from '../../palette';
import type { IdentityBoardProps } from './types';

// Painel da identidade: faixa da marca, cartões (cores, layouts, estilo) e prévia.
const BOARD_H = 'mb-3.5 font-mono text-[0.75rem] font-medium tracking-[0.08em] uppercase text-muted';
const BOARD_NAME_P = 'max-w-[60ch] mt-1 text-[0.9375rem] opacity-90';
const LAYOUT_LI = 'grid gap-0.5 pl-3.5 border-l-2 border-(color:--pop-fill)';
const LAYOUT_SUB_H = 'mb-2 text-[0.8125rem] font-normal text-muted';
const FACT = 'grid gap-0.5 py-2.5';
const FACT_WIDE_FIRST = 'grid gap-0.5 col-span-full pt-4 pb-2.5 border-t border-line';
const FACT_WIDE = 'grid gap-0.5 col-span-full pt-0 pb-2.5';
const FACT_DD = 'text-[0.9375rem]';
// Legenda das prévias do par Feed/Story.
const FIGCAPTION = 'mt-1.5 text-[0.8125rem] font-[650] text-muted';

export default function IdentityBoard({ saved, sampleCounts }: IdentityBoardProps) {
  const palette = parsePalette(saved);

  return (
    <section className="flex flex-col gap-8" aria-labelledby="board-title">
      <div className="relative flex flex-wrap items-center gap-x-8 gap-y-5 px-7 py-6 overflow-hidden rounded-[18px] border border-[color-mix(in_srgb,var(--brand)_55%,transparent)] bg-[linear-gradient(100deg,color-mix(in_srgb,var(--brand)_42%,#0a0a0b)_0%,color-mix(in_srgb,var(--brand)_30%,#0a0a0b)_100%)] text-[#f4f4f6]">
        <BoardPattern kind={saved.motivo} />
        <div className="relative grid place-items-center min-w-[150px] max-w-[260px] px-5 py-3.5 rounded-[14px] bg-white text-(color:--brand-ink) text-[1.25rem] font-extrabold has-[img[data-on-brand=true]]:p-0 has-[img[data-on-brand=true]]:bg-transparent">
          {saved.logoClara || saved.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              className="block max-h-14 max-w-full object-contain"
              src={saved.logoClara || saved.logo}
              alt={`Logo de ${saved.nome}`}
              data-on-brand={!!saved.logoClara}
            />
          ) : (
            <span>{saved.nome}</span>
          )}
        </div>
        <div className="relative flex-[1_1_280px] min-w-0">
          <h2 id="board-title" className="font-display text-[1.375rem] font-semibold leading-[1.1] tracking-[-0.02em]">
            {saved.nome}
          </h2>
          {saved.segmento && <p className={BOARD_NAME_P}>{saved.segmento}</p>}
          {saved.subMarcas && <p className={BOARD_NAME_P}>Sub-marcas: {saved.subMarcas}</p>}
        </div>
      </div>

      <div className="grid items-start gap-9 min-[1100px]:grid-cols-12 min-[1100px]:items-stretch">
        <div className="flex flex-col gap-8 min-w-0 min-[1100px]:contents">
          <section className={`${CARD} min-[1100px]:col-span-7 min-[1100px]:order-1`} aria-labelledby="palette-title">
            <h3 id="palette-title" className={BOARD_H}>
              Cores
            </h3>
            <ul className="grid grid-cols-3 gap-4 [@media(max-width:639px)]:grid-cols-2">
              {palette.map((c) => (
                <li key={`${c.name}-${c.hex}`} className="grid content-start gap-0.5 [@media(max-width:639px)]:min-w-0 [@media(max-width:639px)]:*:[overflow-wrap:anywhere]">
                  <span className="h-20 mb-2.5 border border-[color-mix(in_srgb,var(--ink)_12%,transparent)] rounded-xl" style={{ background: c.hex }} />
                  <strong className="text-[0.9375rem] font-medium">{c.name}</strong>
                  <code className="[font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace] text-[0.8125rem] text-muted">{c.hex}</code>
                  {c.use && <small className="leading-[1.3] text-muted">{c.use}</small>}
                </li>
              ))}
            </ul>
          </section>

          <section className={`${CARD} min-[1100px]:col-span-6 min-[1100px]:order-3`} aria-labelledby="layouts-title">
            <h3 id="layouts-title" className={BOARD_H}>
              Layouts
            </h3>
            <div className="grid gap-5 min-[700px]:grid-cols-[1fr_1fr]">
              <div>
                <h4 className={LAYOUT_SUB_H}>Feed</h4>
                <ul className="grid gap-4">
                  {saved.layouts.map((l) => (
                    <li key={l.tipo} className={LAYOUT_LI}>
                      <strong className="text-[0.9375rem] font-medium">{LAYOUT_LABELS[l.tipo]}</strong>
                      <span className="text-[0.8125rem] text-muted">{l.quando || 'Sem descrição de uso.'}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className={LAYOUT_SUB_H}>Story</h4>
                {saved.layoutsStory.length > 0 ? (
                  <ul className="grid gap-4">
                    {saved.layoutsStory.map((l) => (
                      <li key={l.tipo} className={LAYOUT_LI}>
                        <strong className="text-[0.9375rem] font-medium">{LAYOUT_LABELS[l.tipo]}</strong>
                        <span className="text-[0.8125rem] text-muted">{l.quando || 'Sem descrição de uso.'}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={HINT}>
                    Nenhum story foi analisado, então os stories usam os layouts do feed. Use “Analisar novos posts” e
                    envie alguns stories.
                  </p>
                )}
              </div>
            </div>
          </section>

          <section className={`${CARD} min-[1100px]:col-span-6 min-[1100px]:order-4`} aria-labelledby="style-title">
            <h3 id="style-title" className={BOARD_H}>
              Estilo
            </h3>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-5">
              <div className={FACT}>
                <dt className={PN_EYEBROW}>Desenho de fundo</dt>
                <dd className={FACT_DD}>{MOTIF_LABELS[saved.motivo]}</dd>
              </div>
              <div className={FACT}>
                <dt className={PN_EYEBROW}>Destaque no título</dt>
                <dd className={FACT_DD}>{HIGHLIGHT_LABELS[saved.destaqueEstilo]}</dd>
              </div>
              <div className={FACT}>
                <dt className={PN_EYEBROW}>Logo no post</dt>
                <dd className={FACT_DD}>
                  Feed: {LOGO_POSITION_LABELS[saved.logoPosicao]}
                  {saved.layoutsStory.length > 0 && <>. Story: {LOGO_POSITION_LABELS[saved.logoPosicaoStory]}</>}
                </dd>
              </div>
              <div className={FACT}>
                <dt className={PN_EYEBROW}>Referências da IA</dt>
                <dd className={FACT_DD}>
                  {SAMPLE_KINDS.some((k) => sampleCounts[k] > 0)
                    ? `Guardadas: ${SAMPLE_KINDS.filter((k) => sampleCounts[k] > 0)
                        .map((k) => `${sampleCounts[k]} ${SAMPLE_KIND_LABELS[k]}`)
                        .join(', ')}. A IA de imagem usa algumas delas para criar a arte completa.`
                    : 'Nenhuma guardada ainda. Use “Analisar novos posts” para a IA aprender com a arte dos seus posts.'}
                </dd>
              </div>
              <div data-wide="true" className={FACT_WIDE_FIRST}>
                <dt className={PN_EYEBROW}>Tom de voz</dt>
                <dd className={FACT_DD}>{saved.tomDeVoz}</dd>
              </div>
              <div data-wide="true" className={FACT_WIDE}>
                <dt className={PN_EYEBROW}>Estilo das imagens</dt>
                <dd className={FACT_DD}>{saved.estiloImagem}</dd>
              </div>
              {saved.manual && (
                <div data-wide="true" className={FACT_WIDE}>
                  <dt className={PN_EYEBROW}>Manual de identidade</dt>
                  <dd className={FACT_DD}>Lido e salvo ({saved.manual.length} caracteres). Edite em “Editar identidade”.</dd>
                </div>
              )}
            </dl>
          </section>

          <p className={`${HINT} min-[1100px]:col-[1/-1] min-[1100px]:order-5`}>
            Guardada no banco, na conta da empresa. Quem entra no painel em outro computador ou navegador vê a mesma identidade. As prévias usam texto e foto de exemplo; no post de verdade a IA escreve o texto e gera a foto.
          </p>
        </div>

        <aside className={`${CARD} sticky top-[calc(var(--topbar-h)+12px)] min-[1100px]:static min-[1100px]:col-span-5 min-[1100px]:order-2`} aria-labelledby="sample-title">
          <h3 id="sample-title" className={BOARD_H}>
            Como um post fica
          </h3>
          <div className="flex items-start gap-4">
            <figure className="w-32">
              <SamplePreview brand={saved} formato="instagram-feed-retrato" kind="feed" />
              <figcaption className={FIGCAPTION}>Feed</figcaption>
            </figure>
            <figure className="w-[92px]">
              <SamplePreview brand={saved} formato="instagram-story" kind="story" />
              <figcaption className={FIGCAPTION}>Story{saved.layoutsStory.length === 0 ? ' (padrão do feed)' : ''}</figcaption>
            </figure>
          </div>
        </aside>
      </div>
    </section>
  );
}
