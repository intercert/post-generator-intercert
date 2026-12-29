'use client';

import Link from 'next/link';
import { useState } from 'react';
import ErrorState from '@/components/ui/ErrorState';
import LoadingGrid from '@/components/ui/LoadingGrid';
import { useAccountData } from '@/hooks/use-account-data';
import type { AdsReport } from '@/lib/ads/types';
import { BTN_PRIMARY_FULL, BTN_QUIET_FULL } from '@/styles/geral';
import { PN_NOTE } from '@/styles/painel';
import AdsResults from '../AdsResults';
import ConfigForm from '../ConfigForm';
import NoPermission from '../NoPermission';
import Notice from '../Notice';
import type { AdsViewProps } from './types';

/** Resultados dos anúncios da Meta, lidos na hora. Esta visão só lê: nada aqui cria, pausa ou gasta. */
export default function AdsView({ period }: AdsViewProps) {
  const [editing, setEditing] = useState(false);
  const { state, reload } = useAccountData<AdsReport>(`/api/anuncios?periodo=${period}`);

  const saved = () => {
    setEditing(false);
    reload();
  };

  if (state.status === 'loading') return <LoadingGrid />;
  if (state.status === 'error') return <ErrorState message={state.message} onRetry={reload} />;

  const report = state.data;
  const retry = (
    <button type="button" className={BTN_PRIMARY_FULL} onClick={reload}>
      Tentar de novo
    </button>
  );
  const toInstagram = (
    <Link className={BTN_PRIMARY_FULL} href="/instagram">
      Conectar o Instagram
    </Link>
  );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className={PN_NOTE}>O que os anúncios da empresa no Facebook e no Instagram gastaram e trouxeram. Esta visão é só leitura. Para impulsionar um post, abra-o em Publicações: a campanha nasce pausada. Para decidir onde anunciar, use o{' '}
          <Link className="text-accent-text underline" href="/campanha?passo=plano">
            Plano de anúncios
          </Link>
          .
        </p>
        {report.estado === 'ok' && (
          <div className="flex flex-wrap gap-2">
            <button type="button" className={BTN_QUIET_FULL} onClick={reload}>
              Atualizar
            </button>
            <button type="button" className={BTN_QUIET_FULL} onClick={() => setEditing((v) => !v)} aria-expanded={editing}>
              Configurar conta
            </button>
          </div>
        )}
      </div>

      {report.estado === 'sem-token' && (
        <Notice title="Conecte o Instagram primeiro" actions={toInstagram}>
          O painel lê os anúncios com o mesmo token da Meta guardado em Ajustes, na aba Instagram, e ainda não há nenhum para esta empresa.
        </Notice>
      )}
      {report.estado === 'token-recusado' && (
        <Notice title="A Meta recusou o token" actions={toInstagram}>
          {report.mensagem}
        </Notice>
      )}
      {report.estado === 'limite' && (
        <Notice title="Limite de pedidos da Meta" actions={retry}>
          {report.mensagem}
        </Notice>
      )}
      {report.estado === 'sem-configuracao' && <ConfigForm config={null} onSaved={saved} />}
      {report.estado === 'erro' && (
        <>
          <Notice title="Não foi possível ler os anúncios" actions={retry}>
            {report.mensagem}
          </Notice>
          <ConfigForm config={report.config} onSaved={saved} />
        </>
      )}
      {report.estado === 'sem-permissao' && (
        <>
          <NoPermission report={report} onRetry={reload} />
          <ConfigForm config={report.config} onSaved={saved} />
        </>
      )}
      {report.estado === 'ok' && (
        <>
          {editing && <ConfigForm config={report.config} onSaved={saved} />}
          <AdsResults report={report} />
        </>
      )}
    </>
  );
}
