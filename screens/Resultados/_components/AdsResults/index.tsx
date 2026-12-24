import { countText, dayText, emptyPeriodHint, moneyText, percentText, roasText } from '@/lib/ads/view';
import { PN_GRID, PN_NOTE } from '@/styles/painel';
import CampaignBars from '../CampaignBars';
import DailyChart from '../DailyChart';
import Funnel from '../Funnel';
import Highlights from '../Highlights';
import Notice from '../Notice';
import PixelCard from '../PixelCard';
import RowsTable from '../RowsTable';
import type { ResultsProps } from './types';

/** Os números do período: entrega, caminho até a venda, campanhas, anúncios e Pixel. */
export default function AdsResults({ report }: ResultsProps) {
  const { conta, totais } = report;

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
          A Meta não registrou nenhum anúncio desta conta sendo exibido entre essas datas. {emptyPeriodHint(report.desde, report.ate)}
        </Notice>
      ) : (
        <>
          <Highlights totais={totais} moeda={conta.moeda} />
          <section className={PN_GRID} aria-label="Gráficos">
            <Funnel totais={totais} />
            {report.dias.length > 1 && <DailyChart dias={report.dias} moeda={conta.moeda} />}
          </section>
          {report.campanhas.length > 0 && <CampaignBars campanhas={report.campanhas} moeda={conta.moeda} />}
          <p className={PN_NOTE}>
            Cliques (todos): {countText(totais.cliques)}. CTR: {percentText(totais.ctr)}. Custo por clique: {moneyText(totais.custoPorClique, conta.moeda)}. Valor das
            compras: {moneyText(totais.valorCompras, conta.moeda)}. ROAS (retorno por real investido): {roasText(totais.roas)}. Conversas e compras são só as que a
            Meta atribuiu aos anúncios.
          </p>

          <RowsTable campanhas={report.campanhas} anuncios={report.anuncios} moeda={conta.moeda} />
          {report.cortado && <p className={PN_NOTE}>A lista é muito grande e veio incompleta. Os totais acima são da conta inteira.</p>}
        </>
      )}

      <PixelCard pixel={report.pixel} />
    </>
  );
}
