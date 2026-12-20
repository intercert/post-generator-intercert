'use client';

import { useState } from 'react';
import { FIELD, HINT, LABEL, btn } from '@/styles/agencia';
import { PROVIDERS } from '@/lib/generate/screen-constants';
import type { Provider } from '@/lib/generate/screen-types';
import { DEFAULT_FORMAT_ID, DEFAULT_NETWORK, getFormat, getNetwork } from '@/lib/formats';
import { demoArt, isDemoId, PROMPT_LIMIT } from '@/lib/pipeline-screen';
import { useBrand, useBrandStatus } from '@/hooks/use-brand';
import { useProviders } from '@/hooks/use-providers';
import { useSampleCounts } from '@/hooks/use-samples';
import { generateImage, saveImage, useImageState } from '@/screens/Pipelines/image-store';
import { patchPipeline } from '@/screens/Pipelines/store';
import ApproveButton from '@/screens/Pipelines/_components/ApproveButton';
import ErrorLine from '@/screens/Pipelines/_components/ErrorLine';
import StepCard from '@/screens/Pipelines/_components/StepCard';
import { INPUT, TEXTAREA } from '@/screens/Pipelines/fields';
import { useAction } from '@/screens/Pipelines/use-action';
import type { ImageStepProps } from './types';

const extensionOf = (dataUrl: string) => (dataUrl.startsWith('data:image/svg') ? 'svg' : dataUrl.startsWith('data:image/png') ? 'png' : 'jpg');

/** Passo 1: o prompt à vista e editável, a arte gerada ali mesmo e a aprovação. */
export default function ImageStep({ pipeline }: ImageStepProps) {
  const brand = useBrand();
  const { status: brandStatus, error: brandError } = useBrandStatus();
  const available = useProviders();
  const samples = useSampleCounts();
  const state = useImageState(pipeline.id);
  const { busy, error, run } = useAction();
  const [draft, setDraft] = useState<string | null>(null);
  const [formatId, setFormatId] = useState(DEFAULT_FORMAT_ID);
  const [variant, setVariant] = useState(0);

  const demo = isDemoId(pipeline.id);
  const prompt = draft ?? pipeline.imagem.prompt;
  const dirty = prompt !== pipeline.imagem.prompt;
  const image = state?.unsaved ?? pipeline.imagem.imagem;
  const running = state?.running ?? false;
  const locked = busy || running;
  const format = getFormat(formatId) ?? getNetwork(DEFAULT_NETWORK).formats[0];
  const provider: Provider = available.openai ? 'openai' : (PROVIDERS.find((p) => available[p.id])?.id ?? 'openai');

  async function send(aprovado?: boolean) {
    const ok = await run(() =>
      patchPipeline(pipeline.id, {
        ...(dirty ? { imagem: { prompt } } : {}),
        ...(aprovado === undefined ? {} : { aprovar: { passo: 'imagem', aprovado } })
      })
    );
    if (ok) setDraft(null);
  }

  async function generate() {
    if (demo) {
      // Exemplo: desenha outra arte na tela, sem IA e sem custo
      const words = pipeline.titulo.split(' ');
      const half = Math.ceil(words.length / 2);
      const lines = [words.slice(0, half).join(' '), words.slice(half).join(' ')];
      // Nunca repete a arte que já está na tela
      const next = demoArt(lines, variant + 1) === image ? variant + 2 : variant + 1;
      const imagem = demoArt(lines, next);
      setVariant(next);
      if (await run(() => patchPipeline(pipeline.id, { imagem: { prompt, imagem } }))) setDraft(null);
      return;
    }
    // Como na tela de criar post: com posts de exemplo guardados, a arte com referências é o padrão
    const artMode = samples.feed + samples.story > 0 ? 'referencias' : 'template';
    await generateImage(pipeline.id, prompt, pipeline.titulo, { provider, format, artMode, brand });
  }

  return (
    <StepCard pipeline={pipeline} step="imagem">
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 min-[800px]:grid-cols-[minmax(0,1fr)_minmax(0,320px)]">
        <div className="flex flex-col gap-3 min-w-0">
          <label className={FIELD}>
            <span className={LABEL}>Prompt da imagem</span>
            <textarea className={`${TEXTAREA} min-h-40`} value={prompt} disabled={locked} onChange={(e) => setDraft(e.target.value)} />
          </label>
          {prompt.length > PROMPT_LIMIT && <p className={HINT}>Só os primeiros {PROMPT_LIMIT} caracteres, mais ou menos, vão para a IA.</p>}
          {!demo && (
            <label className={FIELD}>
              <span className={LABEL}>Formato</span>
              <select className={INPUT} value={format.id} disabled={locked} onChange={(e) => setFormatId(e.target.value)}>
                {getNetwork(DEFAULT_NETWORK).formats.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={btn(image ? 'quiet' : 'primary', 'sm')} disabled={locked || !prompt.trim() || (!demo && brandStatus !== 'ready')} onClick={() => void generate()}>
              {running ? 'Gerando…' : image ? 'Gerar de novo' : 'Gerar imagem'}
            </button>
            <ApproveButton approved={pipeline.aprovados.includes('imagem')} disabled={locked || !image || !!state?.unsaved} onApprove={(a) => void send(a)} />
            {dirty && (
              <button type="button" className={btn('quiet', 'sm')} disabled={locked} onClick={() => void send()}>
                Salvar prompt
              </button>
            )}
          </div>
          <p className={HINT}>{demo ? 'No exemplo, a arte é desenhada na tela, sem custo.' : 'Cada geração tem custo (uma IA de texto e uma de imagem). Gerar de novo substitui a arte.'}</p>
          {running && (
            <p className={HINT} role="status">
              Gerando a imagem (pode levar cerca de um minuto)…
            </p>
          )}
          {!demo && brandError && <ErrorLine>Não foi possível ler a marca: {brandError}</ErrorLine>}
          <ErrorLine>{state?.error ?? error}</ErrorLine>
          {state?.unsaved && !running && (
            <button type="button" className={`${btn('primary', 'sm')} self-start`} onClick={() => void saveImage(pipeline.id, state.unsaved!)}>
              Salvar de novo
            </button>
          )}
        </div>
        <div className="flex flex-col items-start gap-2 min-w-0">
          {image ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- data URL gerada no app */}
              <img className="w-full max-w-[320px] h-auto border border-line rounded-(--radius-control)" src={image} alt={`Arte de ${pipeline.titulo}`} />
              {/* A arte do exemplo é inventada: sem exportação */}
              {!demo && (
                <a className={btn('quiet', 'sm')} href={image} download={`pipeline-arte.${extensionOf(image)}`}>
                  Baixar imagem
                </a>
              )}
            </>
          ) : (
            <p className="grid place-items-center w-full max-w-[320px] aspect-[4/5] m-0 p-4 border border-dashed border-line-strong rounded-(--radius-control) text-muted text-center text-[0.875rem]">
              Ainda sem imagem
            </p>
          )}
        </div>
      </div>
    </StepCard>
  );
}
