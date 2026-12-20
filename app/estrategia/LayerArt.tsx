'use client';

import { useEffect, useState } from 'react';
import ConfirmDelete from '@/app/_agencia/ConfirmDelete';
import { HINT, btn } from '@/app/_agencia/ui';
import { PROVIDERS } from '@/app/_home/constants';
import type { Provider } from '@/app/_home/types';
import { DEFAULT_FORMAT_ID, DEFAULT_NETWORK, getFormat, getNetwork } from '@/lib/formats';
import { VERSION_COUNTS, versionLabel, type VersionCount } from '@/lib/strategy/art-versions';
import type { StrategyLayer, StrategyView } from '@/lib/strategy/types';
import { useBrand, useBrandStatus } from '@/lib/use-brand';
import { useProviders } from '@/lib/use-providers';
import { useSampleCounts } from '@/lib/use-samples';
import { artKey, chooseVersion, generateVersions, loadArts, removeArts, useArtState } from './art-store';
import CopyButton from './CopyButton';

const SELECT = 'px-2.5 py-1.5 border border-line rounded-(--radius-control) bg-surface text-ink text-[0.875rem]';
const LABEL = 'flex flex-col gap-1 text-muted text-[0.75rem] font-semibold';
const CAPTION = 'max-h-48 m-0 p-2.5 overflow-auto rounded-(--radius-control) bg-surface text-[0.8125rem] leading-[1.5] whitespace-pre-wrap [overflow-wrap:anywhere]';

/** Arte e legenda de uma camada, em 1 a 3 versões lado a lado. O que fica pronto é salvo; nada é publicado. */
export default function LayerArt({ estrategia, layer, position }: { estrategia: StrategyView; layer: StrategyLayer; position: number }) {
  const brand = useBrand();
  const { status: brandStatus, error: brandError } = useBrandStatus();
  const available = useProviders();
  const samples = useSampleCounts();
  const key = artKey(estrategia.id, position);
  const state = useArtState(key);
  const [count, setCount] = useState<VersionCount>(1);
  const [formatId, setFormatId] = useState(DEFAULT_FORMAT_ID);

  const format = getFormat(formatId) ?? getNetwork(DEFAULT_NETWORK).formats[0];
  const provider: Provider = available.openai ? 'openai' : (PROVIDERS.find((p) => available[p.id])?.id ?? 'openai');
  const running = state?.running ?? false;
  const [confirming, setConfirming] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    loadArts(estrategia.id, position).catch((err: Error) => setLoadError(err.message));
  }, [estrategia.id, position]);

  function generate() {
    // Como na tela de criar post: com posts de exemplo guardados, a arte com referências é o padrão
    const artMode = samples.feed + samples.story > 0 ? 'referencias' : 'template';
    void generateVersions(estrategia, layer, position, count, { provider, format, artMode, brand });
  }

  return (
    <div className="flex flex-col gap-3 min-w-0">
      <div className="flex flex-wrap items-end gap-3">
        <label className={LABEL}>
          Versões
          <select className={SELECT} value={count} disabled={running} onChange={(e) => setCount(Number(e.target.value) as VersionCount)}>
            {VERSION_COUNTS.map((n) => (
              <option key={n} value={n}>
                {n === 1 ? '1 versão' : `${n} versões`}
              </option>
            ))}
          </select>
        </label>
        <label className={LABEL}>
          Formato
          <select className={SELECT} value={format.id} disabled={running} onChange={(e) => setFormatId(e.target.value)}>
            {getNetwork(DEFAULT_NETWORK).formats.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className={btn('primary', 'sm')} disabled={running || brandStatus !== 'ready'} onClick={generate}>
          {running ? 'Gerando…' : 'Gerar arte e legenda'}
        </button>
      </div>
      <p className={HINT}>
        Cada versão tem custo (uma IA de texto e uma de imagem). As artes prontas ficam salvas nesta camada; nada é publicado sozinho.
        {state && !running ? ' Gerar de novo substitui as versões abaixo.' : ''}
      </p>
      {loadError && (
        <p className="m-0 text-danger text-[0.875rem]" role="alert">
          Não foi possível ler as artes salvas: {loadError}
        </p>
      )}
      {brandError && (
        <p className="m-0 text-danger text-[0.875rem]" role="alert">
          Não foi possível ler a marca: {brandError}
        </p>
      )}
      {running && state && (
        <p className={HINT} role="status">
          Gerando a {versionLabel(state.versions.length).toLowerCase()} de {state.total} (pode levar cerca de um minuto cada)…
        </p>
      )}
      {!running && state && state.versions.length < state.total && <p className={HINT}>As versões seguintes não foram geradas por causa do erro.</p>}

      {state && state.versions.length > 0 && (
        <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,220px),1fr))] items-start gap-3 m-0 p-0 list-none">
          {state.versions.map((version, i) => (
            <li
              key={i}
              className="flex flex-col gap-2 min-w-0 p-3 border border-line rounded-(--radius-control) bg-surface-high data-[chosen=true]:border-accent data-[chosen=true]:bg-accent-wash"
              data-chosen={state.chosen === i}
            >
              <h4 className="text-[0.875rem] font-semibold">
                {versionLabel((version.status === 'ok' ? version.value.versao : undefined) ?? i)}
                {state.chosen === i ? ' · escolhida' : ''}
              </h4>
              {version.status === 'erro' ? (
                <>
                  <p className="m-0 text-danger text-[0.8125rem]" role="alert">
                    {version.message}
                  </p>
                  {version.legenda && (
                    <>
                      <p className={HINT}>A imagem não saiu, mas o texto está pronto.</p>
                      <p className={CAPTION} tabIndex={0} aria-label="Legenda">
                        {version.legenda}
                      </p>
                      <div>
                        <CopyButton text={version.legenda} label={`a legenda da ${versionLabel(i)}`} />
                      </div>
                    </>
                  )}
                </>
              ) : (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element -- imagem local (blob) gerada agora */}
                  <img className="w-full h-auto rounded-(--radius-control)" src={version.value.imageUrl} alt={`${versionLabel(i)}: ${version.value.titulo}`} />
                  <p className="m-0 text-[0.875rem] font-semibold [overflow-wrap:anywhere]">{version.value.titulo}</p>
                  <p className={CAPTION} tabIndex={0} aria-label="Legenda">
                    {version.value.legenda}
                  </p>
                  {version.value.aviso && <p className={HINT}>{version.value.aviso}</p>}
                  {version.value.naoSalva && <p className={HINT}>Esta versão não ficou salva: baixe a imagem antes de sair.</p>}
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" className={btn(state.chosen === i ? 'quiet' : 'primary', 'sm')} aria-pressed={state.chosen === i} onClick={() => chooseVersion(key, i)}>
                      {state.chosen === i ? 'Escolhida' : 'Escolher esta'}
                    </button>
                    <CopyButton text={version.value.legenda} label={`a legenda da ${versionLabel(i)}`} />
                    <a className={btn('quiet', 'sm')} href={version.value.imageUrl} download={version.value.fileName}>
                      Baixar imagem
                    </a>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {!running && state && state.versions.some((v) => v.status === 'ok' && v.value.id) && (
        <div>
          <button type="button" className={btn('danger', 'sm')} onClick={() => setConfirming(true)}>
            Excluir artes salvas
          </button>
        </div>
      )}
      {confirming && (
        <ConfirmDelete
          title="Excluir as artes?"
          text="As versões salvas desta camada serão excluídas de vez. Não dá para desfazer."
          onClose={() => setConfirming(false)}
          onConfirm={() => removeArts(estrategia.id, position)}
        />
      )}
    </div>
  );
}
