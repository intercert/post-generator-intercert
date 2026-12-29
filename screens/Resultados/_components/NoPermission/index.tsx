import { BTN_PRIMARY_FULL, BTN_QUIET_FULL } from '@/styles/geral';
import Link from 'next/link';
import Notice from '../Notice';
import type { NoPermissionProps } from './types';

/** O token não consegue ler os anúncios: diz o que falta e o passo a passo na Meta. */
export default function NoPermission({ report, onRetry }: NoPermissionProps) {
  // Com a permissão no token, o que falta é o acesso à conta ou o ID certo: nada de gerar token novo
  const tokenOk = report.temAdsRead === true;
  return (
    <Notice
      title="Sem permissão para ler os anúncios"
      actions={
        <>
          {!tokenOk && (
            <Link className={BTN_PRIMARY_FULL} href="/instagram">
              Colar um token novo
            </Link>
          )}
          <button type="button" className={tokenOk ? BTN_PRIMARY_FULL : BTN_QUIET_FULL} onClick={onRetry}>
            Tentar de novo
          </button>
        </>
      }
    >
      <p>{report.mensagem}</p>
      {!tokenOk && report.permissoes && (
        <p className="mt-2">
          Permissões que o token tem hoje: {report.permissoes.length ? report.permissoes.join(', ') : 'nenhuma'}.
        </p>
      )}
      {tokenOk ? (
        <ol className="mt-3 list-decimal pl-5">
          <li>
            Confira se o número em &quot;ID da conta de anúncios&quot;, logo abaixo, é mesmo o da conta, e não o do Pixel. É o que
            aparece depois de <strong>act=</strong> no endereço do Gerenciador de Anúncios.
          </li>
          <li className="mt-1.5">
            Nas Configurações da empresa (business.facebook.com/settings), em Usuários do sistema, veja se a conta de anúncios
            está atribuída ao usuário do token, com a opção de ver o desempenho.
          </li>
          <li className="mt-1.5">Volte aqui e tente de novo. Não é preciso gerar um token novo.</li>
        </ol>
      ) : (
        <ol className="mt-3 list-decimal pl-5">
          <li>
            Nas Configurações da empresa (business.facebook.com/settings), em Usuários do sistema, escolha o usuário do token e
            atribua a ele a conta de anúncios, com a opção de ver o desempenho. Para ver os eventos do Pixel, atribua também o
            conjunto de dados (Pixel).
          </li>
          <li className="mt-1.5">
            Gere um token novo para esse usuário marcando <strong>ads_read</strong> e também as permissões do Instagram que o
            token atual já tem. Sem elas, publicar e medir os posts deixa de funcionar.
          </li>
          <li className="mt-1.5">Cole o token novo em Ajustes &gt; Instagram, em &quot;Trocar a conta&quot;, e volte aqui.</li>
        </ol>
      )}
    </Notice>
  );
}
