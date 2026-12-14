import { PROVIDERS } from './constants';
import type { Provider } from './types';

/** Ajustes: a IA que escreve o texto; as sem chave no servidor ficam desabilitadas. */
export default function ProviderPicker({
  activeProvider,
  available,
  onProvider
}: {
  activeProvider: Provider;
  available: Record<Provider, boolean>;
  onProvider: (provider: Provider) => void;
}) {
  return (
    <details className="adjust">
      <summary>Ajustes</summary>
      <fieldset className="fs">
        <legend className="sub-q">IA que escreve o texto</legend>
        <div className="row">
          {PROVIDERS.map((p) => (
            <label key={p.id} className="pick">
              <input
                type="radio"
                name="modelo"
                value={p.id}
                checked={activeProvider === p.id}
                disabled={!available[p.id]}
                onChange={() => onProvider(p.id)}
              />
              <span className="face face-pill">{available[p.id] ? p.label : `${p.label} (sem chave)`}</span>
            </label>
          ))}
        </div>
        <p className="hint">Se essa IA falhar, a próxima disponível assume.</p>
      </fieldset>
    </details>
  );
}
