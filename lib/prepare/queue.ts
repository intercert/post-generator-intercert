// Fila das preparações (arte + horário) que o dono pediu. Vive na memória do navegador: continua ao trocar de tela, mas
// para se a aba for fechada ou recarregada (o sino avisa antes). Uma de cada vez, para não disparar várias IAs juntas.
import type { Slot } from '@/lib/calendar';

export type PrepareStatus = 'na-fila' | 'preparando' | 'pronto' | 'falhou';

export interface PrepareOutcome {
  mensagem: string;
  /** Para onde o aviso leva. */
  href: string;
}

export interface PrepareItem extends PrepareOutcome {
  key: string;
  date: string;
  slot: Slot;
  titulo: string;
  status: PrepareStatus;
}

export interface PrepareJob {
  date: string;
  slot: Slot;
  titulo: string;
  run: () => Promise<PrepareOutcome>;
}

export const isBusy = (item: PrepareItem): boolean => item.status === 'na-fila' || item.status === 'preparando';

export function createPrepareQueue(onFinish: () => void = () => {}) {
  let items: PrepareItem[] = [];
  let tail: Promise<void> = Promise.resolve();
  const listeners = new Set<() => void>();

  const publish = (next: PrepareItem[]) => {
    items = next;
    listeners.forEach((l) => l());
  };
  const update = (key: string, patch: Partial<PrepareItem>) => publish(items.map((i) => (i.key === key ? { ...i, ...patch } : i)));

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    getSnapshot: () => items,
    dismiss(key: string) {
      publish(items.filter((i) => i.key !== key || isBusy(i)));
    },
    /** Põe na fila; um pedido do mesmo post que ainda está andando é ignorado (não gera nem cobra duas vezes). */
    add({ date, slot, titulo, run }: PrepareJob): Promise<void> {
      const key = `${date}:${slot}`;
      if (items.some((i) => i.key === key && isBusy(i))) return tail;
      const href = `/?data=${date}&pos=${slot}`;
      publish([{ key, date, slot, titulo, status: 'na-fila', mensagem: '', href }, ...items.filter((i) => i.key !== key)]);
      tail = tail.then(async () => {
        update(key, { status: 'preparando' });
        try {
          update(key, { status: 'pronto', ...(await run()) });
        } catch (error) {
          update(key, { status: 'falhou', mensagem: error instanceof Error ? error.message : 'Não foi possível preparar este post.' });
        }
        onFinish();
      });
      return tail;
    }
  };
}
