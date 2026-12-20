'use client';

import { useUsdRate } from '@/lib/money/use-rate';

/** Diz de onde veio o valor em reais. Sem cotação, avisa que os valores estão em dólar. */
export default function RateNote() {
  const rate = useUsdRate();
  return (
    <p className="text-muted text-[0.8125rem]">
      {rate
        ? `Valores em reais pela cotação do Banco Central de ${rate.data} (US$ 1 = R$ ${rate.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}). São estimativas: a fatura usa a cotação do cartão, com IOF.`
        : 'Valores em dólar: a cotação do Banco Central ainda não chegou.'}
    </p>
  );
}
