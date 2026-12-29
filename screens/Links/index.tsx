'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import CopyButton from '@/components/ui/CopyButton';
import PageHeader from '@/components/ui/PageHeader';
import { apiJson } from '@/lib/api-client';
import type { CaptureConfig, LinkView } from '@/lib/capture/types';
import { BTN_PRIMARY, BTN_QUIET_SM, ERROR_BOX, PN_NOTE, PN_PAGE } from '@/styles/painel';
import FormSettings from './_components/FormSettings';
import HowItWorks from './_components/HowItWorks';
import LinkList from './_components/LinkList';
import NewLinkForm from './_components/NewLinkForm';
import ProfilePage from './_components/ProfilePage';

interface Data {
  links: LinkView[];
  config: CaptureConfig;
  baseUrl: string | null;
}

/** Os links que o dono divulga para receber contatos. Nada daqui envia mensagem a ninguém. */
export default function Links() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<LinkView | null>(null);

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

  const onCreated = async (link: LinkView) => {
    setCreating(false);
    setCreated(link);
    await load();
  };

  // Sem nenhum link, o formulário já vem aberto
  const formOpen = data !== null && (creating || data.links.length === 0);

  return (
    <main className={PN_PAGE}>
      <PageHeader
        href="/links"
        description="Endereços seus para colocar onde você divulga. Quem abre pode deixar o contato, que cai direto em Leads."
        actions={
          data && !formOpen ? (
            <button
              type="button"
              className={BTN_PRIMARY}
              onClick={() => {
                setCreated(null);
                setCreating(true);
              }}
            >
              Criar link
            </button>
          ) : undefined
        }
      />

      <HowItWorks />

      {error && (
        <div className={ERROR_BOX} role="alert">
          <p>{error}</p>
          <button type="button" className={BTN_QUIET_SM} onClick={() => void load()}>
            Tentar de novo
          </button>
        </div>
      )}
      {!data && !error && (
        <p className={PN_NOTE} role="status">
          Carregando…
        </p>
      )}

      {data && (
        <>
          {!data.baseUrl && (
            <p className={ERROR_BOX} role="alert">
              O endereço público do painel não está configurado (PUBLIC_BASE_URL), então ainda não há endereço completo para divulgar. Avise quem cuida do sistema.
            </p>
          )}
          <div className="grid items-start gap-6 min-[1000px]:grid-cols-[minmax(0,1fr)_360px]">
            <div className="flex min-w-0 flex-col gap-6">
              {formOpen && (
                <NewLinkForm temWhatsapp={data.config.whatsapp !== null} onCreated={onCreated} onCancel={data.links.length > 0 ? () => setCreating(false) : undefined} />
              )}
              {created && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-ok-wash px-4 py-3" role="status">
                  <p className="min-w-0 font-semibold text-ok [overflow-wrap:anywhere]">Link “{created.titulo}” criado. Agora copie e cole onde vai divulgar.</p>
                  {data.baseUrl && <CopyButton text={`${data.baseUrl}/c/${created.codigo}`} label={`o endereço de ${created.titulo}`} />}
                </div>
              )}
              {data.links.length > 0 && (
                <>
                  <LinkList links={data.links} baseUrl={data.baseUrl} onChanged={load} />
                  <Link href="/leads" className={`${BTN_QUIET_SM} self-start no-underline`}>
                    Ver quem chegou no Quadro de leads
                  </Link>
                </>
              )}
            </div>
            <aside className="flex min-w-0 flex-col gap-4" aria-label="Página do perfil e formulário">
              <ProfilePage codigo={data.config.bioCodigo} baseUrl={data.baseUrl} total={data.links.filter((l) => l.naBio && l.ativo).length} />
              <FormSettings config={data.config} onSaved={(config) => setData((d) => d && { ...d, config })} />
            </aside>
          </div>
        </>
      )}
    </main>
  );
}
