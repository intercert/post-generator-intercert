'use client';

import { useState } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import { PN_PAGE, PN_TAB, PN_TABS } from '@/styles/painel';
import { loadComments, loadConversations } from './caixa-client';
import CommentCard from './_components/CommentCard';
import ConversationCard from './_components/ConversationCard';
import Panel from './_components/Panel';
import { useList } from './use-list';

type Tab = 'comentarios' | 'direct';
type Filter = 'pendente' | 'todos';

const TABS: ReadonlyArray<{ id: Tab; label: string }> = [
  { id: 'comentarios', label: 'Comentários' },
  { id: 'direct', label: 'Direct' }
];

function Comments({ filter }: { filter: Filter }) {
  const { data, error, loading, reload } = useList(loadComments);
  const items = (data?.comentarios ?? []).filter((c) => filter === 'todos' || c.situacao === 'pendente');
  return (
    <Panel
      loading={loading}
      error={error}
      ready={data !== null}
      avisos={data?.avisos ?? []}
      total={items.length}
      empty={filter === 'pendente' ? 'Nenhum comentário esperando resposta nos posts recentes.' : 'Nenhum comentário nos posts recentes.'}
      onReload={reload}
    >
      {items.map((c) => (
        <CommentCard key={c.id} comment={c} onChanged={reload} />
      ))}
    </Panel>
  );
}

function Direct({ filter }: { filter: Filter }) {
  const { data, error, loading, reload } = useList(loadConversations);
  const items = (data?.conversas ?? []).filter((c) => filter === 'todos' || c.situacao === 'pendente');
  return (
    <Panel
      loading={loading}
      error={error}
      ready={data !== null}
      avisos={data?.avisos ?? []}
      total={items.length}
      empty={filter === 'pendente' ? 'Nenhuma conversa esperando resposta.' : 'Nenhuma conversa recente.'}
      onReload={reload}
    >
      {items.map((c) => (
        <ConversationCard key={c.id} conversation={c} onChanged={reload} />
      ))}
    </Panel>
  );
}

/** Comentários e Direct do Instagram, lidos na hora. A IA sugere, o dono revisa e envia. Não há resposta automática. */
export default function CaixaSocial() {
  const [tab, setTab] = useState<Tab>('comentarios');
  // A aba do Direct só consulta a Meta depois de aberta pela primeira vez
  const [seenDirect, setSeenDirect] = useState(false);
  const [filter, setFilter] = useState<Filter>('pendente');

  return (
    <main className={PN_PAGE}>
      <PageHeader href="/caixa" description="Responda quem comentou e quem chamou no Direct. A IA sugere o texto; nada é enviado sem o seu clique." />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className={PN_TABS} role="tablist" aria-label="Tipo de contato">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`aba-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`painel-${t.id}`}
              className={PN_TAB}
              onClick={() => {
                setTab(t.id);
                if (t.id === 'direct') setSeenDirect(true);
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-[0.875rem]">
          <input type="checkbox" checked={filter === 'todos'} onChange={(e) => setFilter(e.target.checked ? 'todos' : 'pendente')} />
          Mostrar também os resolvidos
        </label>
      </div>
      <div role="tabpanel" id="painel-comentarios" aria-labelledby="aba-comentarios" hidden={tab !== 'comentarios'}>
        <Comments filter={filter} />
      </div>
      <div role="tabpanel" id="painel-direct" aria-labelledby="aba-direct" hidden={tab !== 'direct'}>
        {seenDirect && <Direct filter={filter} />}
      </div>
    </main>
  );
}
