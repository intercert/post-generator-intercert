'use client';

import { useCallback, useEffect, useState } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import { apiJson } from '@/lib/api-client';
import type { CaptureConfig, LinkView } from '@/lib/capture/types';
import { BTN_QUIET_SM, ERROR_BOX, PN_NOTE, PN_PAGE } from '@/styles/painel';
import ConfigCard from './_components/ConfigCard';
import LinkList from './_components/LinkList';
import NewLinkForm from './_components/NewLinkForm';

interface Data {
  links: LinkView[];
  config: CaptureConfig;
  baseUrl: string | null;
}

/** Links rastreados e captura: o que o dono configura e copia. Nada daqui envia mensagem a ninguém. */
export default function Links() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [list, settings] = await Promise.all([
        apiJson<{ links: LinkView[] }>('/api/links', { cache: 'no-store' }),
        apiJson<{ config: CaptureConfig; baseUrl: string | null }>('/api/links/config', { cache: 'no-store' })
      ]);
      setData({ links: list.links, config: settings.config, baseUrl: settings.baseUrl });
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível ler os links.');
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load());
    return () => window.clearTimeout(timer);
  }, [load]);

  return (
    <main className={PN_PAGE}>
      <PageHeader
        href="/links"
        description="Crie o endereço de cada post, story, anúncio ou peça. Quem o abre conta como clique, e quem deixa o contato vira um lead com a origem certa."
      />

      {error && (
        <div className={ERROR_BOX} role="alert">
          <p>{error}</p>
          <button type="button" className={BTN_QUIET_SM} onClick={() => void load()}>
            Tentar de novo
          </button>
        </div>
      )}
      {!data && !error && <p className={PN_NOTE} role="status">Carregando…</p>}

      {data && (
        <>
          {!data.baseUrl && (
            <p className={ERROR_BOX} role="alert">
              O endereço público do painel não está configurado (PUBLIC_BASE_URL), então ainda não há endereço completo para divulgar. Avise quem cuida do sistema.
            </p>
          )}
          <ConfigCard config={data.config} baseUrl={data.baseUrl} onSaved={(config) => setData((d) => d && { ...d, config })} />
          <NewLinkForm temWhatsapp={data.config.whatsapp !== null} onCreated={load} />
          <LinkList links={data.links} baseUrl={data.baseUrl} onChanged={load} />
        </>
      )}
    </main>
  );
}
