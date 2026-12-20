import { splitHashtags } from '@/lib/agents/client-approval-view';
import AnswerForm from '../AnswerForm';
import Notice from '../Notice';
import { open } from '../../open';
import type { ApprovalScreenProps } from '../../types';
import { CARD, CARD_H2, PAGE } from '../../ui';

export default async function Approval({ params }: ApprovalScreenProps) {
  const { codigo } = await params;
  const out = await open(codigo);

  if (out.tipo === 'respondido') {
    return <Notice titulo="Obrigado, sua resposta já chegou" texto={out.decisao === 'aprovado' ? 'Você aprovou este post. Não precisa fazer mais nada.' : 'Você pediu ajustes neste post. Quem cuida dele vai olhar o seu recado.'} />;
  }
  if (out.tipo === 'indisponivel') return <Notice titulo="Este link não está disponível" texto="Ele pode ter vencido ou ter sido cancelado. Peça um novo link a quem enviou o post para você." />;
  if (out.tipo === 'muitas') return <Notice titulo="Muitas tentativas" texto="Espere alguns minutos e abra o link de novo." />;
  if (out.tipo === 'erro') return <Notice titulo="Não foi possível abrir agora" texto="Tente de novo em instantes. Se continuar, avise quem enviou o link." />;

  const { view } = out;
  return (
    <main className={PAGE}>
      <header>
        <p className="text-muted text-[0.875rem]">{view.cliente ? `Post de ${view.cliente}` : 'Post para aprovação'}</p>
        <h1 className="mt-1 mb-2 font-display text-[1.5rem] leading-[1.2] font-[650] [overflow-wrap:anywhere]">{view.titulo}</h1>
        <p className="text-muted text-[0.9375rem] leading-[1.5]">Veja a arte e o texto abaixo. Depois, diga se está tudo certo ou o que precisa mudar.</p>
      </header>

      <section className={CARD} aria-label="O post">
        {view.temImagem && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="block w-full h-auto border border-line rounded-xl bg-surface-variant" src={`/api/public/aprovacao/${codigo}/imagem`} alt={`Arte do post “${view.titulo}”`} />
        )}
        {view.legenda && (
          <div>
            <h2 className={CARD_H2}>Texto do post</h2>
            <p className="text-[1rem] leading-[1.55] whitespace-pre-wrap [overflow-wrap:anywhere]">{view.legenda}</p>
          </div>
        )}
        {view.hashtags.length > 0 && (
          <div>
            <h2 className={CARD_H2}>Hashtags</h2>
            <p className="flex flex-wrap gap-1.5">
              {splitHashtags(view.hashtags).map((t) => (
                <span key={t} className="px-2.5 py-[3px] rounded-full bg-accent-wash text-accent-text text-[0.875rem] [overflow-wrap:anywhere]">
                  {t}
                </span>
              ))}
            </p>
          </div>
        )}
      </section>

      <AnswerForm codigo={codigo} />
    </main>
  );
}
