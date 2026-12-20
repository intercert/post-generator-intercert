import { NETWORKS, type NetworkId } from '@/lib/formats';
import type { ArtMode } from '@/lib/samples';
import ArtModePicker from './ArtModePicker';
import Segmented from './Segmented';
import { CP_FIELD, CP_INPUT, CP_LABEL, CP_MORE, CP_MORE_BODY, CP_MORE_HINT, CP_MORE_SUMMARY, CP_OPTIONAL } from '@/styles/criar-post';

/** "Mais opções": o que quase nunca muda (objetivo, rede social e modo da arte). Abre e fecha sem sair da tela. */
export default function MoreOptions({
  objetivo,
  networkId,
  artMode,
  hasSamples,
  onObjetivo,
  onNetwork,
  onArtMode
}: {
  objetivo: string;
  networkId: NetworkId;
  artMode: ArtMode;
  hasSamples: boolean;
  onObjetivo: (objetivo: string) => void;
  onNetwork: (id: NetworkId) => void;
  onArtMode: (mode: ArtMode) => void;
}) {
  return (
    <details className={CP_MORE}>
      <summary className={CP_MORE_SUMMARY}>
        <span>Mais opções</span>
        <span className={CP_MORE_HINT}>objetivo, rede social e modo da arte</span>
      </summary>
      <div className={CP_MORE_BODY}>
        <div className={CP_FIELD}>
          <label className={CP_LABEL} htmlFor="objetivo">
            O que você quer com este post? <span className={CP_OPTIONAL}>(opcional)</span>
          </label>
          <input
            id="objetivo"
            className={CP_INPUT}
            type="text"
            value={objetivo}
            maxLength={300}
            onChange={(e) => onObjetivo(e.target.value)}
            placeholder="Ex.: postar para engajamento"
          />
        </div>
        <Segmented
          legend="Onde vai publicar?"
          name="rede"
          value={networkId}
          options={NETWORKS.map((n) => ({ value: n.id, label: n.label }))}
          onChange={onNetwork}
          tone="quiet"
          wrap
        />
        <ArtModePicker artMode={artMode} hasSamples={hasSamples} onArtMode={onArtMode} />
      </div>
    </details>
  );
}
