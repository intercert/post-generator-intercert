'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { BrandReview, ReviewPost } from '@/lib/agents/brand-review-types';
import { requestReview } from '@/lib/review-request';

export type ReviewState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; review: BrandReview }
  | { status: 'error'; message: string };

const IDLE: ReviewState = { status: 'idle' };

/**
 * Estado da revisão de marca do post na tela. Não trava nada: o pedido roda à parte e a tela segue. O estado é de um
 * post só (`postKey`): quando a tela passa a mostrar outro, o parecer antigo some e o cartão volta ao começo.
 */
export function useBrandReview(postKey: string) {
  const [held, setHeld] = useState<{ key: string; state: ReviewState }>({ key: postKey, state: IDLE });
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const run = useCallback(
    (post: ReviewPost) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setHeld({ key: postKey, state: { status: 'loading' } });
      requestReview(post, controller.signal).then(
        (review) => {
          if (!controller.signal.aborted) setHeld({ key: postKey, state: { status: 'done', review } });
        },
        (error: unknown) => {
          if (controller.signal.aborted) return;
          const message = error instanceof TypeError ? 'Não foi possível falar com o servidor. Verifique a conexão e tente de novo.' : error instanceof Error ? error.message : 'Não foi possível revisar o texto agora.';
          setHeld({ key: postKey, state: { status: 'error', message } });
        }
      );
    },
    [postKey]
  );

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setHeld({ key: postKey, state: IDLE });
  }, [postKey]);

  return { state: held.key === postKey ? held.state : IDLE, run, reset };
}
