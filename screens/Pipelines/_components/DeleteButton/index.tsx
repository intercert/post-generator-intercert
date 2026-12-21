'use client';

import { btn } from '@/styles/agencia';
import { confirmDialog } from '@/components/ui/ConfirmDialog';
import ErrorLine from '@/screens/Pipelines/_components/ErrorLine';
import { removePipeline } from '@/screens/Pipelines/store';
import { useAction } from '@/screens/Pipelines/use-action';
import type { DeleteButtonProps } from './types';

/** Excluir um pipeline de verdade, com confirmação. Os posts já salvos no Calendário continuam lá. */
export default function DeleteButton({ pipeline, onDeleted }: DeleteButtonProps) {
  const { busy, error, run } = useAction();

  const onClick = async () => {
    const ok = await confirmDialog({
      title: 'Excluir este pipeline?',
      text: `“${pipeline.titulo}” sai da lista, com a imagem, os números e a análise. Os posts já salvos no Calendário continuam lá. Não dá para desfazer.`,
      confirmLabel: 'Excluir',
      danger: true
    });
    if (!ok) return;
    if (await run(() => removePipeline(pipeline.id))) onDeleted?.();
  };

  return (
    <div className="flex flex-col gap-1 items-start">
      <button type="button" className={btn('danger', 'sm')} disabled={busy} onClick={onClick}>
        {busy ? 'Excluindo…' : 'Excluir pipeline'}
      </button>
      {error && <ErrorLine>{error}</ErrorLine>}
    </div>
  );
}
