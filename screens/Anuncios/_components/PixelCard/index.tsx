import Card from '@/components/ui/Card';
import { countText, dayText, pixelDatesDisagree } from '@/lib/ads/view';
import { PN_NOTE, PN_SECTION_H2 } from '@/styles/painel';
import type { PixelCardProps } from './types';

/** Os avisos que o site mandou ao Pixel nos últimos dias, com o estado próprio quando não dá para ler. */
export default function PixelCard({ pixel }: PixelCardProps) {
  return (
    <Card label="Eventos recebidos pelo Pixel">
      <h2 className={PN_SECTION_H2}>Eventos recebidos pelo Pixel{pixel.estado === 'ok' && pixel.nome ? `: ${pixel.nome}` : ''}</h2>
      {pixel.estado === 'sem-pixel' && <p className={PN_NOTE}>Nenhum Pixel configurado. Informe o ID em &quot;Configurar conta&quot;.</p>}
      {(pixel.estado === 'sem-permissao' || pixel.estado === 'erro') && (
        <p role="status" className={PN_NOTE}>
          {pixel.mensagem}
        </p>
      )}
      {pixel.estado === 'ok' && (
        <>
          <p className={PN_NOTE}>
            O painel pediu à Meta os eventos de {dayText(pixel.desde)} a {dayText(pixel.ate)} (ela só entrega os dias mais recentes).
            {pixel.ultimoEvento && ` Último evento: ${new Date(pixel.ultimoEvento).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}.`}
          </p>
          {pixelDatesDisagree(pixel.ultimoEvento, pixel.desde, pixel.eventos.length) && (
            <p role="status" className="rounded-lg bg-warn-wash px-4 py-3 text-[0.875rem] font-semibold text-warn-text">
              As datas não batem: a Meta informa que o último evento foi antes desse intervalo, mas devolveu eventos mesmo assim.
              Confira as datas no Gerenciador de Eventos.
            </p>
          )}
          {pixel.eventos.length === 0 ? (
            <p className={PN_NOTE}>Nenhum evento recebido nesse intervalo.</p>
          ) : (
            <ul className="flex max-w-[26rem] flex-col">
              {pixel.eventos.map((event) => (
                <li key={event.nome} className="flex items-baseline justify-between gap-4 border-b border-line py-2 last:border-b-0">
                  <span className="min-w-0 break-words">{event.nome}</span>
                  <span className="font-mono tabular-nums">{countText(event.total)}</span>
                </li>
              ))}
            </ul>
          )}
          <p className={PN_NOTE}>
            É a contagem de avisos que chegaram, de qualquer origem, e não só dos anúncios. Um mesmo pedido enviado pelo navegador
            e pelo servidor pode aparecer duas vezes: para resultados, use os números acima.
          </p>
        </>
      )}
    </Card>
  );
}
