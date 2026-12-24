import Link from 'next/link';
import { campaignHref, CAMPAIGN_STEPS, CAMPAIGN_STEP_LABEL, type CampaignStep } from '@/lib/campaign/steps';
import { CARD, FOCUS_RING } from '@/styles/agencia';
import type { StepBarProps } from './types';

const STEP = `inline-flex items-center gap-2 px-3 py-1.5 border-[1.5px] border-line rounded-full text-[0.875rem] font-semibold text-muted no-underline hover:border-accent-text hover:text-ink aria-[current=step]:border-accent aria-[current=step]:bg-accent aria-[current=step]:text-on-accent ${FOCUS_RING}`;

/** Onde se está no caminho, sempre à vista, e o botão do próximo passo (os `children`). */
export default function StepBar({ passo, focus, children }: StepBarProps) {
  const href = (step: CampaignStep) => campaignHref(step === 'plano' ? { passo: step, id: focus } : { passo: step, estrategia: step === 'pedir' ? '' : focus });
  return (
    <nav className={`${CARD} flex-row! flex-wrap items-center gap-3 py-3!`} aria-label="Passos da campanha">
      <ol className="flex flex-wrap gap-1.5 m-0 p-0 list-none">
        {CAMPAIGN_STEPS.map((step, i) => (
          <li key={step}>
            <Link className={STEP} href={href(step)} aria-current={step === passo ? 'step' : undefined}>
              <span aria-hidden="true" className="font-mono">
                {i + 1}
              </span>
              {CAMPAIGN_STEP_LABEL[step]}
            </Link>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center justify-end gap-2 ml-auto">{children}</div>
    </nav>
  );
}
