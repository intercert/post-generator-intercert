import Hot from '@/components/ui/Hot';
import Sentence from '@/components/ui/Sentence';
import Underline from '@/components/ui/Underline';
import { formatUsd } from '@/lib/ai/usage-view';
import { PERIOD_LABELS } from '../../period';
import type { SummaryProps } from './types';

export default function Summary({ u }: SummaryProps) {
  return (
    <Sentence>
      O painel gastou <Hot>{formatUsd(u.totals.costUsd)}</Hot> com IA em {PERIOD_LABELS[u.period]}
      {u.byTask[0] ? (
        <>
          , e <Underline>{u.byTask[0].label.toLowerCase()} foi a tarefa que mais pesou</Underline>
        </>
      ) : null}
      .
    </Sentence>
  );
}
