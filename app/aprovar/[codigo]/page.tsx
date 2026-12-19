import { headers } from 'next/headers';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { ApiError } from '@/lib/api-error';
import { LinkAnsweredError, lookup, type ClientView } from '@/lib/agents/client-approval';
import { approvalDeps } from '@/lib/agents/client-approval-repo';
import { splitHashtags } from '@/lib/agents/client-approval-view';
import { guarded } from '@/lib/agents/client-approval-http';
import AnswerForm from '../AnswerForm';
import { CARD, CARD_H2, NOTICE_TEXT, NOTICE_TITLE, PAGE } from '../ui';
import '../aprovar.css';

// PÚBLICA (sem login, `proxy.ts`): o cliente vê o post e responde. Sem barra, dock nem chamadas ao painel (AppShell e
// BrandTheme a tratam como a tela de login). Sem cookies, sem scripts de terceiros; o endereço não vai em Referer nem
// em buscador. Esta página lê o link pelo mesmo núcleo e pelo mesmo limite de tentativas das rotas públicas.

export const metadata: Metadata = {
  title: 'Aprovação do post',
  robots: { index: false, follow: false, nocache: true },
  referrer: 'no-referrer'
};

type Outcome = { tipo: 'ok'; view: ClientView } | { tipo: 'respondido'; decisao: 'aprovado' | 'ajustes' } | { tipo: 'indisponivel' } | { tipo: 'muitas' } | { tipo: 'erro' };

async function open(codigo: string): Promise<Outcome> {
  // Lê o relógio, o IP e o banco: só em tempo de pedido, nunca na pré-renderização
  await connection();
  try {
    const view = await guarded(await headers(), codigo, 'ver', () => lookup(approvalDeps(), codigo));
    return { tipo: 'ok', view };
  } catch (error) {
    if (error instanceof LinkAnsweredError) return { tipo: 'respondido', decisao: error.decisao };
    if (error instanceof ApiError && error.status === 404) return { tipo: 'indisponivel' };
    if (error instanceof ApiError && error.status === 429) return { tipo: 'muitas' };
    console.error('Erro ao abrir a aprovação do cliente:', error);
    return { tipo: 'erro' };
  }
}

function Notice({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <main className={PAGE}>
      <section className={`${CARD} items-start`} role="status">
        <h1 className={NOTICE_TITLE}>{titulo}</h1>
        <p className={NOTICE_TEXT}>{texto}</p>
      </section>
    </main>
  );
}

async function Approval({ params }: { params: PageProps<'/aprovar/[codigo]'>['params'] }) {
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

export default function ApprovalPage({ params }: PageProps<'/aprovar/[codigo]'>) {
  return (
    <Suspense
      fallback={
        <main className={PAGE} aria-busy="true">
          <section className={`${CARD} items-start`}>
            <p className={NOTICE_TEXT}>Abrindo o post…</p>
          </section>
        </main>
      }
    >
      <Approval params={params} />
    </Suspense>
  );
}
