import Card from '@/components/ui/Card';
import Eyebrow from '@/components/ui/Eyebrow';
import { countText, moneyText } from '@/lib/ads/view';
import { PN_GRID, PN_KPI, PN_NOTE, PN_NUM } from '@/styles/painel';
import type { HighlightsProps } from './types';

/** Os quatro números que respondem "valeu a pena?", cada um com uma frase em português comum. */
export default function Highlights({ totais, moeda }: HighlightsProps) {
  const money = (value: number | null) => moneyText(value, moeda);
  const cards = [
    { label: 'Você investiu', value: money(totais.gasto), note: 'Quanto a Meta cobrou pelos anúncios no período.' },
    { label: 'Pessoas alcançadas', value: countText(totais.alcance), note: `Pessoas diferentes. O anúncio apareceu ${countText(totais.impressoes)} vezes.` },
    {
      label: 'Conversas iniciadas',
      value: countText(totais.conversas),
      note: totais.custoPorConversa === null ? 'Nenhuma conversa de WhatsApp ou Direct veio dos anúncios.' : `Cada conversa custou ${money(totais.custoPorConversa)}.`
    },
    {
      label: 'Compras no site',
      value: countText(totais.compras),
      note: totais.custoPorCompra === null ? 'O Pixel não registrou compra vinda dos anúncios.' : `Cada compra custou ${money(totais.custoPorCompra)}.`
    }
  ];

  return (
    <section className={PN_GRID} aria-label="Resumo do período">
      {cards.map((c) => (
        <Card key={c.label} className={`col-span-12 min-[520px]:col-span-6 min-[1000px]:col-span-3 ${PN_KPI}`} label={c.label}>
          <Eyebrow>{c.label}</Eyebrow>
          <p className={PN_NUM}>{c.value}</p>
          <span className={PN_NOTE}>{c.note}</span>
        </Card>
      ))}
    </section>
  );
}
