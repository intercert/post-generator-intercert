import { PROVIDERS } from '@/lib/generate/screen-constants';
import Segmented from './Segmented';
import type { Provider } from '@/lib/generate/screen-types';

/** Ordem de leitura do desenho. `PROVIDERS` guarda a ordem de preferência do servidor e não muda. */
const DISPLAY_ORDER: readonly Provider[] = ['claude', 'openai', 'gemini'];

/** A IA que escreve o texto; as sem chave no servidor ficam desabilitadas. */
export default function ProviderPicker({
  activeProvider,
  available,
  onProvider
}: {
  activeProvider: Provider;
  available: Record<Provider, boolean>;
  onProvider: (provider: Provider) => void;
}) {
  const options = DISPLAY_ORDER.map((id) => {
    const label = PROVIDERS.find((p) => p.id === id)?.label ?? id;
    return { value: id, label, disabled: !available[id], note: available[id] ? undefined : 'sem chave' };
  });
  return (
    <Segmented
      legend="IA do texto"
      name="modelo"
      value={activeProvider}
      options={options}
      onChange={onProvider}
      tone="quiet"
      hint="Se essa IA falhar, a próxima disponível assume."
    />
  );
}
