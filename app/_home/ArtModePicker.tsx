import Link from 'next/link';
import type { ArtMode } from '@/lib/samples';
import { ART_MODE_OPTIONS } from '@/lib/generate/screen-constants';
import Segmented from './Segmented';
import { CP_FIELD, CP_HINT } from '@/styles/criar-post';

/** Como criar a arte: por IA com referências (só com posts de exemplo guardados) ou por template. */
export default function ArtModePicker({
  artMode,
  hasSamples,
  onArtMode
}: {
  artMode: ArtMode;
  hasSamples: boolean;
  onArtMode: (mode: ArtMode) => void;
}) {
  return (
    <div className={CP_FIELD}>
      <Segmented
        legend="Como criar a arte?"
        name="modo-arte"
        value={artMode}
        options={ART_MODE_OPTIONS.map((m) => {
          const disabled = m.id === 'referencias' && !hasSamples;
          return { value: m.id, label: m.label, disabled, note: disabled ? 'sem referências' : undefined };
        })}
        onChange={onArtMode}
        tone="quiet"
        hint={ART_MODE_OPTIONS.find((m) => m.id === artMode)?.hint}
      />
      {!hasSamples && (
        <p className={CP_HINT}>
          Para usar referências, guarde posts de exemplo em <Link href="/marca">Identidade</Link> com “Analisar novos posts”.
        </p>
      )}
    </div>
  );
}
