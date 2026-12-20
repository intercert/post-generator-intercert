'use client';

import { CHIP } from '@/styles/agencia';
import type { PipelineHealth } from '@/lib/pipeline/types';
import { HEALTH_LABEL } from '@/lib/pipeline-screen';
import { cn } from '@/lib/utils';
import type { HealthChipProps } from './types';

const HEALTH_TONE: Record<PipelineHealth, string> = {
  'indo-bem': 'bg-ok-wash text-ok',
  'precisa-ajuste': 'bg-warn-wash text-warn-text',
  'poucos-dados': 'bg-surface-variant text-muted'
};

export default function HealthChip({ health }: HealthChipProps) {
  return <span className={cn(CHIP, HEALTH_TONE[health])}>{HEALTH_LABEL[health]}</span>;
}
