import Link from 'next/link';
import type { ArtMode } from '@/lib/samples';
import { ART_MODE_OPTIONS } from './constants';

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
    <div className="block">
      <fieldset className="fs">
        <legend className="sub-q">Como criar a arte?</legend>
        <div className="row">
          {ART_MODE_OPTIONS.map((m) => {
            const disabled = m.id === 'referencias' && !hasSamples;
            return (
              <label key={m.id} className="pick">
                <input
                  type="radio"
                  name="modo-arte"
                  value={m.id}
                  checked={artMode === m.id}
                  disabled={disabled}
                  onChange={() => onArtMode(m.id)}
                />
                <span className="face face-pill">{disabled ? `${m.label} (sem referências)` : m.label}</span>
              </label>
            );
          })}
        </div>
        <p className="hint">{ART_MODE_OPTIONS.find((m) => m.id === artMode)?.hint}</p>
        {!hasSamples && (
          <p className="hint">
            Para usar referências, guarde posts de exemplo em <Link href="/marca">Identidade</Link> com “Analisar novos posts”.
          </p>
        )}
      </fieldset>
    </div>
  );
}
