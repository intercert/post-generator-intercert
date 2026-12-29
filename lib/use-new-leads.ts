'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiJson } from '@/lib/api-client';

/** Quantos contatos dos links ainda estão em "Novo". Relê ao trocar de tela, ao voltar para a aba e a cada minuto. */
export function useNewLeads(): number {
  const pathname = usePathname();
  const [total, setTotal] = useState(0);
  useEffect(() => {
    let alive = true;
    const read = () => {
      if (document.hidden) return;
      apiJson<{ total: number }>('/api/leads/novos', { cache: 'no-store' })
        .then((data) => alive && setTotal(data.total))
        .catch(() => undefined);
    };
    read();
    const timer = window.setInterval(read, 60_000);
    window.addEventListener('focus', read);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', read);
    };
  }, [pathname]);
  return total;
}
