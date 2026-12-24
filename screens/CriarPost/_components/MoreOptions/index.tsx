import { NETWORKS } from '@/lib/formats';
import ArtModePicker from '../ArtModePicker';
import Segmented from '../Segmented';
import { CP_MORE, CP_MORE_BODY, CP_MORE_HINT, CP_MORE_SUMMARY } from '@/styles/criar-post';
import type { MoreOptionsProps } from './types';

/** "Mais opções": o que quase nunca muda (rede social e modo da arte). Abre e fecha sem sair da tela. */
export default function MoreOptions({
  networkId,
  artMode,
  hasSamples,
  onNetwork,
  onArtMode
}: MoreOptionsProps) {
  return (
    <details className={CP_MORE}>
      <summary className={CP_MORE_SUMMARY}>
        <span>Mais opções</span>
        <span className={CP_MORE_HINT}>rede social e modo da arte</span>
      </summary>
      <div className={CP_MORE_BODY}>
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
