// O rodízio de formatos da pauta, garantido por regra e não só pedido à IA: dois posts seguidos nunca saem no mesmo
// formato, e uma pauta com quatro ou mais usa os quatro. Só troca o formato de quem quebra a regra.
import { SUGGESTION_FORMATS, type SuggestionFormat } from '@/lib/agents/suggestion-format';

export function rotateFormats<T extends { date: string; formato: SuggestionFormat }>(proposals: readonly T[]): T[] {
  const out = proposals.map((p) => ({ ...p })).sort((a, b) => a.date.localeCompare(b.date));
  const count = (f: SuggestionFormat) => out.filter((p) => p.formato === f).length;
  const sameDay = (i: number) => out.filter((p, j) => j !== i && p.date === out[i].date).map((p) => p.formato);

  for (let i = 1; i < out.length; i++) {
    const previous = out[i - 1].formato;
    if (out[i].formato !== previous) continue;
    const taken = [previous, ...sameDay(i)];
    const options = SUGGESTION_FORMATS.filter((f) => !taken.includes(f)).sort((a, b) => count(a) - count(b));
    if (options[0]) out[i].formato = options[0];
  }

  if (out.length >= SUGGESTION_FORMATS.length) {
    for (const missing of SUGGESTION_FORMATS.filter((f) => count(f) === 0)) {
      // Cede o lugar o formato mais repetido
      const [index] = out.map((_, i) => i).sort((a, b) => count(out[b].formato) - count(out[a].formato) || a - b);
      out[index].formato = missing;
    }
  }
  return out;
}
