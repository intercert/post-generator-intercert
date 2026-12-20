'use client';

// Confirmação na janela do próprio sistema, no lugar da janela cinza do navegador. Quem pede chama `confirmDialog(...)`
// e espera a resposta; a janela é desenhada uma vez só, por `<ConfirmHost />` na casca.
import { usePathname } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';
import Modal from '@/components/Modal';
import { btn } from '@/app/_agencia/ui';

export interface ConfirmOptions {
  title: string;
  text: string;
  /** O verbo do botão que confirma ("Excluir", "Publicar"). */
  confirmLabel: string;
  cancelLabel?: string;
  /** Ação que apaga ou desfaz algo: botão na cor de perigo. */
  danger?: boolean;
}

let pending: (ConfirmOptions & { resolve: (ok: boolean) => void }) | null = null;
const listeners = new Set<() => void>();
const notifyAll = () => listeners.forEach((notify) => notify());

function settle(ok: boolean) {
  const current = pending;
  pending = null;
  notifyAll();
  current?.resolve(ok);
}

export function confirmDialog(options: ConfirmOptions): Promise<boolean> {
  // Um pedido por vez: o anterior, sem resposta, vale como "não"
  pending?.resolve(false);
  return new Promise((resolve) => {
    pending = { ...options, resolve };
    notifyAll();
  });
}

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
};

export default function ConfirmHost() {
  const request = useSyncExternalStore(subscribe, () => pending, () => null);
  const pathname = usePathname();

  // Mudou de tela com a janela aberta: a pergunta perde o sentido e nada é feito
  useEffect(() => () => settle(false), [pathname]);

  if (!request) return null;
  return (
    <Modal
      title={request.title}
      onClose={() => settle(false)}
      footer={
        <>
          <button type="button" className={btn('quiet', 'sm')} onClick={() => settle(false)}>
            {request.cancelLabel ?? 'Cancelar'}
          </button>
          <button type="button" className={btn(request.danger ? 'danger' : 'primary', 'sm')} onClick={() => settle(true)}>
            {request.confirmLabel}
          </button>
        </>
      }
    >
      <p className="whitespace-pre-line [overflow-wrap:anywhere]">{request.text}</p>
    </Modal>
  );
}
