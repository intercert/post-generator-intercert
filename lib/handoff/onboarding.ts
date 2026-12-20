// Os passos do "Comece por aqui". Funções puras. `null` = ainda não dá para saber (carregando ou a leitura falhou):
// não conta como feito nem como pendente.
import type { BusinessProfile } from '@/lib/business/types';
import type { AccountView } from '@/lib/publishing/types';

export type StepKey = 'marca' | 'ficha' | 'instagram' | 'post';
export type StepsDone = Record<StepKey, boolean | null>;

export const ONBOARDING_STEPS: readonly { key: StepKey; titulo: string; href: string; dica: string }[] = [
  { key: 'marca', titulo: 'Identidade visual', href: '/marca', dica: 'A IA aprende a cara da empresa.' },
  { key: 'ficha', titulo: 'Ficha do negócio', href: '/negocio', dica: 'Produtos, preços e atendimento.' },
  { key: 'instagram', titulo: 'Instagram', href: '/instagram', dica: 'Para publicar e medir.' },
  { key: 'post', titulo: 'Primeiro post', href: '/', dica: 'Crie e salve um post num dia.' }
];

export function businessFilled(ficha: BusinessProfile): boolean {
  const texts = [ficha.site, ficha.canais, ficha.publico, ficha.diferenciais, ficha.nuncaDizer];
  const rows = [...ficha.produtos.map((p) => p.nome), ...ficha.descontos.map((d) => d.descricao), ...ficha.duvidas.map((q) => q.pergunta)];
  return [...texts, ...rows].some((v) => !!v?.trim());
}

export const accountReady = (account: AccountView): boolean => account.conectada && (account.estado === 'conectada' || account.estado === 'perto_de_vencer');

/** O primeiro passo pendente depois do atual, dando a volta; null quando não há. */
export function nextStep(done: StepsDone, current?: StepKey) {
  const from = ONBOARDING_STEPS.findIndex((s) => s.key === current) + 1;
  const ordered = [...ONBOARDING_STEPS.slice(from), ...ONBOARDING_STEPS.slice(0, from)];
  return ordered.find((s) => s.key !== current && done[s.key] === false) ?? null;
}

export const allDone = (done: StepsDone): boolean => ONBOARDING_STEPS.every((s) => done[s.key] === true);
