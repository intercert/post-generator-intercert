'use client';

import { CARD, CHIP, EYEBROW, HINT, btn } from '@/styles/agencia';
import CopyButton from '@/components/ui/CopyButton';
import PlaceInCalendar from '@/components/ui/PlaceInCalendar';
import { scriptDay } from '@/lib/handoff/planning';
import type { VideoView } from '@/lib/video/types';
import { VIDEO_STYLES } from '@/lib/video/styles';
import { fileName, sceneTime, scriptMeta, scriptToText } from '@/lib/video/view';
import type { FactProps, ScriptBoardProps } from './types';

const H2 = 'font-display text-[1.25rem] font-semibold';
const H3 = 'font-display text-[1.0625rem] font-semibold';

/** Baixa o roteiro em .txt (com BOM, para o Bloco de Notas acertar os acentos). */
function download(roteiro: VideoView) {
  const url = URL.createObjectURL(new Blob(['\uFEFF', scriptToText(roteiro)], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName(roteiro.titulo);
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function Fact({ label, children }: FactProps) {
  if (!children) return null;
  return (
    <div>
      <dt className={EYEBROW}>{label}</dt>
      <dd className="m-0 mt-0.5 text-[0.9375rem]">{children}</dd>
    </div>
  );
}

/** O roteiro aberto: como a IA entendeu, o gancho, as cenas no tempo, o acabamento e o prompt de motion. */
export default function ScriptBoard({ roteiro, onDelete }: ScriptBoardProps) {
  const caption = [roteiro.legenda, roteiro.hashtags.join(' ')].filter(Boolean).join('\n\n');
  return (
    <div className="flex flex-col gap-4 min-w-0 [overflow-wrap:anywhere]">
      <section className={`${CARD} gap-3`} aria-label="Resumo do roteiro">
        <div>
          <h2 className={H2}>{roteiro.titulo}</h2>
          <p className={HINT}>{scriptMeta(roteiro)}</p>
        </div>
        {roteiro.origem === 'modelo' && <span className={`${CHIP} self-start bg-warn-wash text-warn-text`}>Roteiro padrão: a IA falhou</span>}
        <div>
          <span className={EYEBROW}>Como entendi o pedido</span>
          <p className="mt-1 text-[0.9375rem]">{roteiro.entendimento}</p>
        </div>
        {roteiro.estilo && (
          <div>
            <span className={EYEBROW}>Estilo: {VIDEO_STYLES[roteiro.estilo].nome}</span>
            <p className="mt-1 text-[0.9375rem]">{roteiro.estiloPorque}</p>
            <p className={HINT}>{VIDEO_STYLES[roteiro.estilo].producao}</p>
          </div>
        )}
        <div className="px-4 py-3 border border-accent rounded-(--radius-control) bg-accent-wash">
          <span className={EYEBROW}>Gancho</span>
          <p className="mt-1 text-[1.0625rem] font-semibold">{roteiro.gancho}</p>
        </div>
        {roteiro.avisos.length > 0 && (
          <div className="px-4 py-3 border border-warn rounded-(--radius-control) bg-warn-wash" role="note" aria-label="Avisos">
            <strong className="text-[0.875rem]">Avisos</strong>
            <ul className="mt-1 mb-0 pl-5 list-disc text-[0.875rem]">
              {roteiro.avisos.map((aviso, i) => (
                <li key={i}>{aviso}</li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <CopyButton text={scriptToText(roteiro)} label="o roteiro inteiro" />
          <button type="button" className={btn('quiet', 'sm')} onClick={() => download(roteiro)}>
            Baixar .txt
          </button>
          <button type="button" className={btn('danger', 'sm')} onClick={onDelete}>
            Excluir
          </button>
        </div>
        <div className="flex flex-col items-start gap-1.5">
          <span className={EYEBROW}>Próximo passo</span>
          <PlaceInCalendar draft={scriptDay(roteiro)} />
        </div>
      </section>

      <section className={`${CARD} gap-3`} aria-label="Cenas">
        <h3 className={H3}>Cenas na linha do tempo</h3>
        {/* Cada faixa tem a largura proporcional à duração da cena */}
        <div className="flex gap-0.5 h-7" aria-hidden="true">
          {roteiro.cenas.map((c, i) => (
            <span key={i} className="grid place-items-center min-w-0 basis-0 rounded-[6px] border border-accent bg-accent-wash font-mono text-[0.75rem]" style={{ flexGrow: c.fim - c.inicio }}>
              {i + 1}
            </span>
          ))}
        </div>
        <ol className="flex flex-col gap-3 m-0 p-0 list-none">
          {roteiro.cenas.map((c, i) => (
            <li key={i} className="px-4 py-3 border border-line rounded-(--radius-control)">
              <p className="mb-2 font-semibold">
                Cena {i + 1} <span className="text-muted font-normal">· {sceneTime(c)}</span>
              </p>
              <dl className="grid grid-cols-[minmax(0,1fr)] gap-2 m-0 min-[700px]:grid-cols-2">
                <Fact label="Na tela">{c.visual}</Fact>
                <Fact label="Animação">{c.animacao}</Fact>
                <Fact label="Texto na tela">{c.textoTela}</Fact>
                <Fact label="Narração">{c.narracao}</Fact>
                <Fact label="Som">{c.som}</Fact>
              </dl>
              {c.prompt && (
                <div className="flex flex-col items-start gap-2 mt-2">
                  <p className={HINT}>Prompt visual: {c.prompt}</p>
                  <CopyButton text={c.prompt} label="o prompt da cena" />
                </div>
              )}
            </li>
          ))}
        </ol>
      </section>

      <section className={`${CARD} gap-3`} aria-label="Acabamento e publicação">
        <dl className="flex flex-col gap-3 m-0">
          <Fact label="Trilha sugerida">{roteiro.trilha}</Fact>
          <Fact label="Chamada final">{roteiro.chamadaFinal}</Fact>
        </dl>
        <div className="flex flex-col items-start gap-2">
          <span className={EYEBROW}>Legenda e hashtags</span>
          <p className="whitespace-pre-line text-[0.9375rem]">{caption}</p>
          <CopyButton text={caption} label="a legenda" />
        </div>
        <div>
          <span className={EYEBROW}>Dicas de como produzir</span>
          <ul className="mt-1 mb-0 pl-5 list-disc text-[0.9375rem]">
            {roteiro.dicas.map((dica, i) => (
              <li key={i}>{dica}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className={`${CARD} gap-3`} aria-label="Prompt para gerar o motion">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className={H3}>Prompt para gerar o motion</h3>
          <CopyButton text={roteiro.promptMotion} label="o prompt de motion" />
        </div>
        <p className={HINT}>Cole numa IA que programa (Claude Code ou Antigravity) para receber o vídeo feito com Remotion (React), já em MP4.</p>
        <pre className="m-0 max-h-80 overflow-auto px-4 py-3 border border-line rounded-(--radius-control) bg-surface-high font-mono text-[0.8125rem] whitespace-pre-wrap">{roteiro.promptMotion}</pre>
      </section>
    </div>
  );
}
