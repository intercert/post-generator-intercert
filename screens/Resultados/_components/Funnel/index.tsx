import Card from '@/components/ui/Card';
import { barPercent, countText, stepText } from '@/lib/ads/view';
import { PN_EYEBROW, PN_NOTE, PN_SECTION_H2, SPAN_6 } from '@/styles/painel';
import type { FunnelProps, FunnelRowProps } from './types';

function Row({ label, value, max, detail }: FunnelRowProps) {
  return (
    <li className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[0.875rem] text-ink">{label}</span>
        <span className="font-mono text-[0.9375rem] font-medium text-ink tabular-nums">{countText(value)}</span>
      </div>
      <div className="h-3 rounded-[4px] bg-surface-high" aria-hidden="true">
        <div className="h-full rounded-[4px] bg-brand" style={{ width: `${barPercent(value, max)}%` }} />
      </div>
      {detail && <span className={PN_NOTE}>{detail}</span>}
    </li>
  );
}

/** Onde as pessoas param: de quem viu o anúncio até a conversa ou a compra. */
export default function Funnel({ totais: t }: FunnelProps) {
  // A escala parte dos cliques: contra as exibições, todas as outras barras virariam um ponto
  const max = Math.max(t.cliquesNoLink ?? 0, t.conversas ?? 0, t.visitas ?? 0);
  const list = 'flex flex-col gap-3';
  return (
    <Card className={SPAN_6} label="Do anúncio ao resultado">
      <h2 className={PN_SECTION_H2}>Do anúncio ao resultado</h2>
      <ul className={list}>
        <li className="flex items-baseline justify-between gap-3">
          <span className="text-[0.875rem] text-ink">O anúncio apareceu (vezes)</span>
          <span className="font-mono text-[0.9375rem] font-medium text-ink tabular-nums">{countText(t.impressoes)}</span>
        </li>
        <Row label="Clicaram no link" value={t.cliquesNoLink} max={max} detail={stepText(t.cliquesNoLink, t.impressoes, 'vezes que apareceu')} />
      </ul>
      <h3 className={PN_EYEBROW}>Quem foi para a conversa</h3>
      <ul className={list}>
        <Row label="Iniciaram conversa" value={t.conversas} max={max} detail={stepText(t.conversas, t.cliquesNoLink, 'cliques')} />
      </ul>
      <h3 className={PN_EYEBROW}>Quem foi para o site</h3>
      <ul className={list}>
        <Row label="Chegaram à página" value={t.visitas} max={max} detail={stepText(t.visitas, t.cliquesNoLink, 'cliques')} />
        <Row label="Puseram no carrinho" value={t.carrinhos} max={max} />
        <Row label="Começaram a pagar" value={t.checkouts} max={max} />
        <Row label="Compraram" value={t.compras} max={max} detail={stepText(t.compras, t.visitas, 'visitas')} />
      </ul>
      <p className={PN_NOTE}>O traço (—) quer dizer que a Meta não informou o número, em geral porque não houve nenhum.</p>
    </Card>
  );
}
