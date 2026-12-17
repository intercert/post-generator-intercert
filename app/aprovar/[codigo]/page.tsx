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
    <main className="ac-page">
      <section className="ac-card ac-notice" role="status">
        <h1>{titulo}</h1>
        <p>{texto}</p>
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
    <main className="ac-page">
      <header className="ac-head">
        <p className="ac-kicker">{view.cliente ? `Post de ${view.cliente}` : 'Post para aprovação'}</p>
        <h1>{view.titulo}</h1>
        <p className="ac-lead">Veja a arte e o texto abaixo. Depois, diga se está tudo certo ou o que precisa mudar.</p>
      </header>

      <section className="ac-card" aria-label="O post">
        {view.temImagem && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="ac-art" src={`/api/public/aprovacao/${codigo}/imagem`} alt={`Arte do post “${view.titulo}”`} />
        )}
        {view.legenda && (
          <div className="ac-block">
            <h2>Texto do post</h2>
            <p className="ac-caption">{view.legenda}</p>
          </div>
        )}
        {view.hashtags.length > 0 && (
          <div className="ac-block">
            <h2>Hashtags</h2>
            <p className="ac-tags">{splitHashtags(view.hashtags).map((t) => <span key={t}>{t}</span>)}</p>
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
        <main className="ac-page" aria-busy="true">
          <section className="ac-card ac-notice">
            <p>Abrindo o post…</p>
          </section>
        </main>
      }
    >
      <Approval params={params} />
    </Suspense>
  );
}
