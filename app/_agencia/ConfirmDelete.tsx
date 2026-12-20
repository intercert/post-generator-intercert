'use client';

import { useState } from 'react';
import Modal from '@/components/Modal';
import { btn } from './ui';

/** Confirmação antes de apagar. `onConfirm` que falha mostra o motivo e mantém a janela. */
export default function ConfirmDelete({ title, text, onClose, onConfirm }: { title: string; text: string; onClose: () => void; onConfirm: () => Promise<unknown> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível excluir.');
      setBusy(false);
    }
  }

  return (
    <Modal
      title={title}
      onClose={() => {
        if (!busy) onClose();
      }}
      footer={
        <>
          <button type="button" className={btn('quiet', 'sm')} disabled={busy} onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className={btn('danger', 'sm')} disabled={busy} onClick={() => void confirm()}>
            {busy ? 'Excluindo…' : 'Excluir'}
          </button>
        </>
      }
    >
      <p className="[overflow-wrap:anywhere]">{text}</p>
      {error && (
        <p className="text-danger text-[0.875rem]" role="alert">
          {error}
        </p>
      )}
    </Modal>
  );
}
