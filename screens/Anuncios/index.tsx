'use client';

import Link from 'next/link';
import { useState } from 'react';
import ErrorState from '@/components/ui/ErrorState';
import LoadingGrid from '@/components/ui/LoadingGrid';
import PageHeader from '@/components/ui/PageHeader';
import { useAccountData } from '@/hooks/use-account-data';
import { ADS_PERIODS, ADS_PERIOD_LABEL, type AdsPeriod, type AdsReport } from '@/lib/ads/types';
import { BTN_PRIMARY_FULL, BTN_QUIET_FULL } from '@/styles/geral';
import { PN_BAR, PN_BAR_START, PN_PAGE, PN_TAB, PN_TABS } from '@/styles/painel';
import ConfigForm from './_components/ConfigForm';
import NoPermission from './_components/NoPermission';
import Notice from './_components/Notice';
import Results from './_components/Results';

/** Resultados dos anúncios da Meta, lidos na hora. A tela só lê: nada aqui cria, pausa ou gasta. */
export default function AdsScreen() {
  const [period, setPeriod] = useState<AdsPeriod>('7d');
  const [editing, setEditing] = useState(false);
  const { state, reload } = useAccountData<AdsReport>(`/api/anuncios?periodo=${period}`);

  const header = (
    <PageHeader
      href="/anuncios"
      description="O que os anúncios da empresa no Facebook e no Instagram gastaram e trouxeram. Só leitura: nada aqui cria, pausa nem altera campanhas."
    />
  );

  const bar = (
    <section className={PN_BAR} aria-label="Período">
      <div className={PN_BAR_START}>
        <div className={PN_TABS} role="tablist" aria-label="Período de análise">
          {ADS_PERIODS.map((p) => (
            <button key={p} type="button" role="tab" className={PN_TAB} aria-selected={p === period} onClick={() => setPeriod(p)}>
              {ADS_PERIOD_LABEL[p]}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={BTN_QUIET_FULL} onClick={reload}>
          Atualizar
        </button>
        {state.status === 'ok' && state.data.estado === 'ok' && (
          <button type="button" className={BTN_QUIET_FULL} onClick={() => setEditing((v) => !v)} aria-expanded={editing}>
            Configurar conta
          </button>
        )}
      </div>
    </section>
  );

  const saved = () => {
    setEditing(false);
    reload();
  };

  if (state.status === 'loading') {
    return (
      <main className={PN_PAGE}>
        {header}
        {bar}
        <LoadingGrid />
      </main>
    );
  }
  if (state.status === 'error') {
    return (
      <main className={PN_PAGE}>
        {header}
        <ErrorState message={state.message} onRetry={reload} />
      </main>
    );
  }

  const report = state.data;
  const retry = (
    <button type="button" className={BTN_PRIMARY_FULL} onClick={reload}>
      Tentar de novo
    </button>
  );
  const toInstagram = (
    <Link className={BTN_PRIMARY_FULL} href="/instagram">
      Abrir a tela Instagram
    </Link>
  );

  return (
    <main className={PN_PAGE}>
      {header}
      {report.estado === 'ok' && bar}

      {report.estado === 'sem-token' && (
        <Notice title="Conecte o Instagram primeiro" actions={toInstagram}>
          O painel lê os anúncios com o mesmo token da Meta guardado na tela Instagram, e ainda não há nenhum para esta empresa.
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
          <Results report={report} />
        </>
      )}
    </main>
  );
}
