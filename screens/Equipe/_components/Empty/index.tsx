import { PN_EMPTY, PN_EMPTY_H2, PN_EMPTY_P } from '@/styles/painel';

export default function Empty() {
  return (
    <div className={PN_EMPTY}>
      <h2 className={PN_EMPTY_H2}>Os agentes ainda não trabalharam</h2>
      <p className={PN_EMPTY_P}>Quando você gerar um post, pedir uma pauta ou mandar um pedido à agência, cada agente passa a mostrar aqui o que fez, quanto custou e quanto você o aprova.</p>
    </div>
  );
}
