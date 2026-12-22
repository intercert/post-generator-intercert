import Card from '@/components/ui/Card';
import Eyebrow from '@/components/ui/Eyebrow';
import { ADS_PERIOD_LABEL } from '@/lib/ads/types';
import { countText, dayText, moneyText, percentText, roasText } from '@/lib/ads/view';
import { PN_GRID, PN_KPI, PN_NOTE, PN_NUM_MD, PN_SECTION_H2, SPAN_4 } from '@/styles/painel';
import Notice from '../Notice';
import PixelCard from '../PixelCard';
import RowsTable from '../RowsTable';
import type { ResultsProps, StatProps } from './types';

function Stat({ label, value, note }: StatProps) {
  return (
    <Card className={`${SPAN_4} ${PN_KPI}`} label={label}>
      <Eyebrow>{label}</Eyebrow>
      <p className={PN_NUM_MD}>{value}</p>
      {note && <span className={PN_NOTE}>{note}</span>}
    </Card>
  );
}

/** Os números do período: entrega, caminho até a venda, campanhas, anúncios e Pixel. */
export default function Results({ report }: ResultsProps) {
  const { conta, totais } = report;
  const money = (value: number | null) => moneyText(value, conta.moeda);

  return (
    <>
      <p className={PN_NOTE}>
        {conta.nome}: de {dayText(report.desde)} a {dayText(report.ate)}, no fuso da conta de anúncios. O dia de hoje ainda está
        acontecendo, e a Meta pode levar algumas horas para fechar os números.
      </p>
      {!conta.ativa && (
        <p role="alert" className="rounded-lg bg-warn-wash px-4 py-3 font-semibold text-warn-text">
          A Meta informa que esta conta de anúncios não está ativa. Confira o pagamento e a situação dela no Gerenciador de
          Anúncios.
        </p>
      )}

      {totais === null ? (
        <Notice title="Sem dados neste período">
          A Meta não registrou nenhum anúncio desta conta sendo exibido entre essas datas. Se a campanha começou há pouco, espere
          algumas horas ou escolha um período maior que &quot;{ADS_PERIOD_LABEL.hoje}&quot;.
        </Notice>
      ) : (
        <>
          <section className={PN_GRID} aria-label="Entrega dos anúncios">
            <Stat label="Valor gasto" value={money(totais.gasto)} />
            <Stat label="Impressões" value={countText(totais.impressoes)} />
            <Stat label="Alcance" value={countText(totais.alcance)} note="Pessoas diferentes que viram" />
            <Stat label="Cliques" value={countText(totais.cliques)} note="Todos os cliques no anúncio" />
            <Stat label="CTR" value={percentText(totais.ctr)} note="Cliques a cada 100 impressões" />
            <Stat label="Custo por clique" value={money(totais.custoPorClique)} />
          </section>

          <h2 className={PN_SECTION_H2}>Do anúncio à venda</h2>
          <section className={PN_GRID} aria-label="Caminho até a venda">
            <Stat label="Cliques no link" value={countText(totais.cliquesNoLink)} />
            <Stat label="Visitas à página" value={countText(totais.visitas)} />
            <Stat label="Adicionou ao carrinho" value={countText(totais.carrinhos)} />
            <Stat label="Iniciou o checkout" value={countText(totais.checkouts)} />
            <Stat label="Compras" value={countText(totais.compras)} />
            <Stat label="Custo por compra" value={money(totais.custoPorCompra)} note="Valor gasto ÷ compras" />
            <Stat label="Valor das compras" value={money(totais.valorCompras)} />
            <Stat label="ROAS" value={roasText(totais.roas)} note="Valor das compras ÷ valor gasto" />
          </section>
          <p className={PN_NOTE}>
            Visitas, carrinhos, checkouts e compras são só os que a Meta atribuiu aos anúncios, e não todas as vendas do site. O
            traço (—) quer dizer que a Meta não informou o número, em geral porque não houve nenhum.
          </p>

          <RowsTable campanhas={report.campanhas} anuncios={report.anuncios} moeda={conta.moeda} />
          {report.cortado && <p className={PN_NOTE}>A lista é muito grande e veio incompleta. Os totais acima são da conta inteira.</p>}
        </>
      )}

      <PixelCard pixel={report.pixel} />
    </>
  );
}
