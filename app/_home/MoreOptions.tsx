import { NETWORKS, type NetworkId } from '@/lib/formats';
import type { ArtMode } from '@/lib/samples';
import ArtModePicker from './ArtModePicker';
import Segmented from './Segmented';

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
    <details className="cp-more">
      <summary>
        <span>Mais opções</span>
        <span className="cp-more-hint">objetivo, rede social e modo da arte</span>
      </summary>
      <div className="cp-more-body">
        <div className="cp-field">
          <label className="cp-label" htmlFor="objetivo">
            O que você quer com este post? <span className="cp-optional">(opcional)</span>
          </label>
          <input
            id="objetivo"
            className="cp-input"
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
