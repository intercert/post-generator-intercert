import Hot from '@/components/ui/Hot';
import Sentence from '@/components/ui/Sentence';
import Underline from '@/components/ui/Underline';
import { agentInfo } from '@/lib/agents/roster';
import { formatMicroUsd } from '@/lib/agents/team-format';
import { PERIOD_LABELS } from '../../period';
import type { SummaryProps } from './types';

export default function Summary({ team }: SummaryProps) {
  const priciest = team.mostExpensive ? agentInfo(team.mostExpensive.agent).nome : null;
  return (
    <Sentence>
      A equipe custou <Hot>{formatMicroUsd(team.totals.costMicroUsd)}</Hot> em {PERIOD_LABELS[team.period]}
      {priciest ? (
        <>
          , e <Underline>{priciest.toLowerCase()} foi quem mais pesou</Underline>
        </>
      ) : null}
      .
    </Sentence>
  );
}
