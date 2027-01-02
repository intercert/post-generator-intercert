'use client';

import Link from 'next/link';
import { useFollowUps } from '@/lib/use-follow-ups';
import { useNavBadges } from '@/lib/use-nav-badges';
import { useNewLeads } from '@/lib/use-new-leads';
import { CARD, HINT, PAGE, btn } from '@/styles/agencia';
import { TOUCH } from '@/styles/touch';
import type { TodoRow } from './types';

const many = (n: number, one: string, other: string) => `${n} ${n === 1 ? one : other}`;

const ALWAYS: TodoRow[] = [
  { titulo: 'Quer vender algo novo?', ajuda: 'Siga os 5 passos da campanha', botao: 'Nova campanha', href: '/campanha' },
  { titulo: 'Post fora de campanha', ajuda: 'Gerar, aprovar e agendar', botao: 'Criar post', href: '/' },
  { titulo: 'Comentários e Direct', ajuda: 'Veja quem está esperando resposta', botao: 'Abrir', href: '/caixa' }
];

function Row({ row, primary }: { row: TodoRow; primary?: boolean }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border border-line rounded-(--radius-control) bg-surface-high">
      <div className="min-w-0">
        <strong>{row.titulo}</strong>
        <p className={HINT}>{row.ajuda}</p>
      </div>
      <Link className={btn(primary ? 'primary' : 'quiet', 'sm')} href={row.href}>
        {row.botao}
      </Link>
    </li>
  );
}

/** A primeira tela: o que está esperando o dono e os três caminhos para começar algo. */
export default function Home() {
  const badges = useNavBadges();
  const newLeads = useNewLeads();
  const followUps = useFollowUps();
  const { total } = badges.aprovacoes;

  const todo: TodoRow[] = [
    ...(total > 0 ? [{ titulo: `${many(total, 'item esperando', 'itens esperando')} sua aprovação`, ajuda: 'Nada sai sem o seu clique', botao: 'Aprovar', href: '/aprovacoes' }] : []),
    ...(newLeads > 0 ? [{ titulo: `${many(newLeads, 'contato novo', 'contatos novos')} pelos seus links`, ajuda: 'Responda enquanto o interesse está quente', botao: 'Ver', href: '/leads' }] : []),
    ...(followUps > 0 ? [{ titulo: `${many(followUps, 'lead esperando', 'leads esperando')} seu retorno`, ajuda: 'Há uma sugestão de mensagem em cada um', botao: 'Ver', href: '/leads' }] : []),
    ...(badges.calendario > 0 ? [{ titulo: `${many(badges.calendario, 'post pendente', 'posts pendentes')} até hoje`, ajuda: 'No Calendário', botao: 'Abrir', href: '/calendario' }] : [])
  ];

  return (
    <main className={`${PAGE} ${TOUCH}`}>
      <div>
        <h1 className="font-display text-[1.75rem] font-semibold">O que fazer hoje</h1>
        <p className={HINT}>Uma lista só. Resolveu, some.</p>
      </div>
      <section className={`${CARD} gap-3 max-w-[52rem]`} aria-label="Esperando você">
        {todo.length === 0 ? (
          <p className={HINT}>Nada esperando você agora.</p>
        ) : (
          <ul className="flex flex-col gap-2 m-0 p-0 list-none">
            {todo.map((row, i) => (
              <Row key={row.titulo} row={row} primary={i === 0} />
            ))}
          </ul>
        )}
      </section>
      <section className={`${CARD} gap-3 max-w-[52rem]`} aria-label="Começar algo">
        <ul className="flex flex-col gap-2 m-0 p-0 list-none">
          {ALWAYS.map((row, i) => (
            <Row key={row.titulo} row={row} primary={i === 0 && todo.length === 0} />
          ))}
        </ul>
      </section>
    </main>
  );
}
