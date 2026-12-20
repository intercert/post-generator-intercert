'use client';

import Link from 'next/link';
import { btn } from '@/styles/agencia';
import { nextStep } from '@/lib/handoff/onboarding';
import type { NextLinkProps } from './types';

export default function NextLink({ done, atual }: NextLinkProps) {
  const next = nextStep(done, atual);
  if (!next) return null;
  return (
    <Link className={`${btn('primary', 'sm')} self-start`} href={next.href}>
      Próximo passo: {next.titulo}
    </Link>
  );
}
