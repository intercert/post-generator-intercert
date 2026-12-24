'use client';

import Modal from '@/components/ui/Modal';
import { useDemoMode } from '@/hooks/use-demo';
import { BTN_QUIET_FULL } from '@/styles/geral';
import DemoExport from '../DemoExport';
import RealExport from '../RealExport';
import type { ExportDialogProps } from './types';

/** "Exportar relatório": os relatórios para imprimir (ou salvar em PDF) e em CSV. Com o exemplo ligado, sem exportação. */
export default function ExportDialog({ period, onClose }: ExportDialogProps) {
  const { demo } = useDemoMode();
  return (
    <Modal
      title="Exportar relatório"
      description="Para imprimir, salvar em PDF ou abrir numa planilha."
      onClose={onClose}
      footer={
        <button type="button" className={BTN_QUIET_FULL} onClick={onClose}>
          Fechar
        </button>
      }
    >
      {/* Sair da tela com a janela modal aberta deixaria a próxima travada: ela fecha antes; voltando, o endereço a reabre */}
      <div
        className="flex flex-col gap-6"
        onClickCapture={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey) return;
          if ((e.target as HTMLElement).closest('a')) e.currentTarget.closest('dialog')?.close();
        }}
      >
        {demo ? <DemoExport /> : <RealExport period={period} />}
      </div>
    </Modal>
  );
}
