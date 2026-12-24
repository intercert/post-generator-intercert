import Card from '@/components/ui/Card';
import { barPercent, countText, moneyText } from '@/lib/ads/view';
import { PN_NOTE, PN_SECTION_H2 } from '@/styles/painel';
import type { CampaignBarsProps } from './types';

const SHOWN = 8;

/** Para onde foi o dinheiro e o que cada campanha trouxe. */
export default function CampaignBars({ campanhas, moeda }: CampaignBarsProps) {
  const max = Math.max(0, ...campanhas.map((c) => c.gasto ?? 0));
  const money = (value: number | null) => moneyText(value, moeda);
  return (
    <Card label="Gasto por campanha">
      <h2 className={PN_SECTION_H2}>Para onde foi o dinheiro</h2>
      <ul className="flex flex-col gap-4">
        {campanhas.slice(0, SHOWN).map((c) => (
          <li key={c.id} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 text-[0.875rem] font-medium break-words text-ink">{c.nome}</span>
              <span className="font-mono text-[0.9375rem] font-medium whitespace-nowrap text-ink tabular-nums">{money(c.gasto)}</span>
            </div>
            <div className="h-3 rounded-[4px] bg-surface-high" aria-hidden="true">
              <div className="h-full rounded-[4px] bg-brand" style={{ width: `${barPercent(c.gasto, max)}%` }} />
            </div>
            <span className={PN_NOTE}>
              {c.conversas !== null
                ? `${countText(c.conversas)} conversas, a ${money(c.custoPorConversa)} cada`
                : c.compras !== null
                  ? `${countText(c.compras)} compras, a ${money(c.custoPorCompra)} cada`
                  : `${countText(c.cliquesNoLink)} cliques no link, sem conversa nem compra informada`}
            </span>
          </li>
        ))}
      </ul>
      {campanhas.length > SHOWN && <p className={PN_NOTE}>As {SHOWN} que mais gastaram. Todas estão na tabela abaixo.</p>}
    </Card>
  );
}
