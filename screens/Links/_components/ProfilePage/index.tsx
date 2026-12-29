import CopyButton from '@/components/ui/CopyButton';
import { PN_NOTE } from '@/styles/painel';
import type { ProfilePageProps } from './types';

/** A página pública que junta os links marcados: um endereço só para o perfil do Instagram. */
export default function ProfilePage({ codigo, baseUrl, total }: ProfilePageProps) {
  const address = `${baseUrl ?? ''}/b/${codigo}`;
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5" aria-labelledby="links-perfil">
      <h2 id="links-perfil" className="font-display text-[1.125rem] font-semibold">
        Link do seu perfil
      </h2>
      <p className="text-[0.9375rem]">Cole este endereço no perfil do Instagram. Ele abre uma página com os seus links, e a pessoa escolhe o assunto.</p>
      {baseUrl && (
        <>
          <p className="font-mono text-[0.8125rem] [overflow-wrap:anywhere]">{address}</p>
          <div className="flex flex-wrap items-center gap-3">
            <CopyButton text={address} label="o endereço do perfil" />
            <a href={address} target="_blank" rel="noreferrer" className="text-[0.875rem] font-medium text-accent-text">
              Ver a página
            </a>
          </div>
        </>
      )}
      <p className={PN_NOTE}>{total === 0 ? 'Nenhum link aparece nela ainda.' : total === 1 ? '1 link aparece nela.' : `${total} links aparecem nela.`}</p>
    </section>
  );
}
