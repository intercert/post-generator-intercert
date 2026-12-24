'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import type { UrlWatcherProps } from './types';

/**
 * Avisa quando o endereço muda, inclusive por um link para esta mesma tela. Fica num Suspense só dele: ler o endereço não
 * pode segurar o resto da tela.
 */
export default function UrlWatcher({ onUrl }: UrlWatcherProps) {
  const search = useSearchParams().toString();
  useEffect(() => onUrl(search), [search, onUrl]);
  return null;
}
