'use client';

import { useEffect, useState } from 'react';
import { apiJson } from '@/lib/api-client';
import { EMPTY_BUSINESS, type BusinessProfile } from '@/lib/business/types';
import { accountReady, businessFilled, type StepsDone } from '@/lib/handoff/onboarding';
import { usePostsStatus, useSavedPosts } from '@/lib/post-store';
import { refreshAccountView, useAccountView } from '@/hooks/use-account-view';
import { useBrandConfigured, useBrandStatus } from '@/hooks/use-brand';

/** `versao` muda quando a tela salva algo, para o quadro ler de novo. */
export function useSteps(versao: string | number): StepsDone {
  const brandConfigured = useBrandConfigured();
  const { status: brandStatus } = useBrandStatus();
  const posts = useSavedPosts();
  const { status: postsStatus } = usePostsStatus();
  const account = useAccountView();
  const [ficha, setFicha] = useState<boolean | null>(null);

  useEffect(() => refreshAccountView(), [versao]);

  useEffect(() => {
    let cancelled = false;
    apiJson<{ ficha: BusinessProfile }>('/api/negocio', { cache: 'no-store' })
      .then((data) => {
        if (!cancelled) setFicha(businessFilled({ ...EMPTY_BUSINESS, ...data.ficha }));
      })
      // Sem resposta, o passo fica "não conferido"
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [versao]);

  return {
    marca: brandStatus === 'ready' ? brandConfigured : null,
    ficha,
    instagram: account ? accountReady(account) : null,
    post: postsStatus === 'ready' ? Object.keys(posts).length > 0 : null
  };
}
