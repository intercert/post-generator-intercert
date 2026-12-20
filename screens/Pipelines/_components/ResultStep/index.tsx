'use client';

import { useEffect, useState } from 'react';
import { FIELD, HINT, LABEL, btn } from '@/styles/agencia';
import { amountText, DEMO_PUBLICATIONS, isDemoId, parseAmount } from '@/lib/pipeline-screen';
import type { InsightPostView } from '@/lib/publishing/insights-view';
import { listPublications } from '@/lib/pipeline/client';
import { patchPipeline } from '@/screens/Pipelines/store';
import ApproveButton from '@/screens/Pipelines/_components/ApproveButton';
import ErrorLine from '@/screens/Pipelines/_components/ErrorLine';
import StepCard from '@/screens/Pipelines/_components/StepCard';
import { INPUT } from '@/screens/Pipelines/fields';
import { messageOf, useAction } from '@/screens/Pipelines/use-action';
import type { ResultStepProps } from './types';

const FIELDS = [
  ['gasto', 'Gasto (R$)'],
  ['contatos', 'Contatos'],
  ['vendas', 'Vendas']
] as const;
type Key = (typeof FIELDS)[number][0];

const optionLabel = (p: InsightPostView) => `${new Date(p.publishedAt).toLocaleDateString('pt-BR')} · ${p.legenda.slice(0, 60)}`;

/** Passo 5: o que o dono informa e a publicação do Instagram ligada ao pipeline. */
export default function ResultStep({ pipeline }: ResultStepProps) {
  const demo = isDemoId(pipeline.id);
  const [draft, setDraft] = useState<Partial<Record<Key, string>>>({});
  const [posts, setPosts] = useState<InsightPostView[] | null>(demo ? DEMO_PUBLICATIONS : null);
  const [postsError, setPostsError] = useState<string | null>(null);
  const { busy, error, run } = useAction();

  useEffect(() => {
    if (demo) return;
    listPublications()
      .then(setPosts)
      .catch((e: unknown) => setPostsError(messageOf(e)));
  }, [demo]);

  const parsed = FIELDS.flatMap(([key]) => {
    const text = draft[key];
    return text === undefined ? [] : [[key, parseAmount(text, key !== 'gasto')] as const];
  });
  const invalid = parsed.some(([, v]) => v === undefined);
  const dirty = parsed.length > 0;

  async function send(aprovado?: boolean) {
    const ok = await run(() =>
      patchPipeline(pipeline.id, {
        ...(dirty ? { resultado: Object.fromEntries(parsed) } : {}),
        ...(aprovado === undefined ? {} : { aprovar: { passo: 'resultado', aprovado } })
      })
    );
    if (ok) setDraft({});
  }

  const linked = pipeline.publicacaoId;

  return (
    <StepCard pipeline={pipeline} step="resultado">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 min-[640px]:grid-cols-3">
        {FIELDS.map(([key, label]) => (
          <label key={key} className={FIELD}>
            <span className={LABEL}>{label}</span>
            <input
              className={INPUT}
              inputMode={key === 'gasto' ? 'decimal' : 'numeric'}
              placeholder="Não informado"
              value={draft[key] ?? amountText(pipeline.resultado[key])}
              aria-invalid={parsed.some(([k, v]) => k === key && v === undefined)}
              disabled={busy}
              onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
            />
          </label>
        ))}
      </div>
      {invalid && <ErrorLine>Use só números (contatos e vendas sem casas decimais).</ErrorLine>}
      <label className={FIELD}>
        <span className={LABEL}>Publicação do Instagram</span>
        <select className={INPUT} value={linked ?? ''} disabled={busy || !posts} onChange={(e) => void run(() => patchPipeline(pipeline.id, { publicacaoId: e.target.value || null }))}>
          <option value="">Nenhuma</option>
          {linked && !posts?.some((p) => p.publicationId === linked) && <option value={linked}>Publicação escolhida</option>}
          {posts?.map((p) => (
            <option key={p.publicationId} value={p.publicationId}>
              {optionLabel(p)}
            </option>
          ))}
        </select>
      </label>
      {posts?.length === 0 && <p className={HINT}>Ainda não há publicações feitas pelo app.</p>}
      {postsError && <ErrorLine>Não foi possível ler as publicações: {postsError}</ErrorLine>}
      <div className="flex flex-wrap items-center gap-2">
        <ApproveButton approved={pipeline.aprovados.includes('resultado')} disabled={busy || invalid} onApprove={(a) => void send(a)} />
        {dirty && (
          <button type="button" className={btn('quiet', 'sm')} disabled={busy || invalid} onClick={() => void send()}>
            Salvar resultado
          </button>
        )}
      </div>
      <ErrorLine>{error}</ErrorLine>
    </StepCard>
  );
}
