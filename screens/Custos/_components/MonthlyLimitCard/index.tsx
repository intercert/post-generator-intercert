'use client';

import { useAccountData } from '@/hooks/use-account-data';
import { ERROR_BOX } from '@/styles/painel';
import type { MonthlyStatus } from '@/lib/ai/budget';
import LimitForm from '../LimitForm';

// Teto mensal de gasto com IA da empresa: situação do mês, aviso quando perto ou acima e o formulário do limite.

const URL_TETO = '/api/ia/teto';

export default function MonthlyLimitCard() {
  const { state, reload } = useAccountData<MonthlyStatus>(URL_TETO);
  if (state.status === 'loading') return null;
  if (state.status === 'error') {
    return (
      <div className={ERROR_BOX} role="alert">
        Não foi possível ler o limite mensal: {state.message}{' '}
        <button type="button" className="cursor-pointer bg-transparent p-0 underline" onClick={reload}>
          Tentar de novo
        </button>
      </div>
    );
  }
  return <LimitForm initial={state.data} />;
}
