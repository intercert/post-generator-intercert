'use client';

// Liga o "Preparar" ao que o app já faz no Criar post (mesma geração e mesma gravação) e à fila que o sino mostra.
import { useCallback, useSyncExternalStore } from 'react';
import { useBrand } from '@/hooks/use-brand';
import { calendarStore, setEntryStatus } from '@/hooks/use-calendar';
import { useProviders } from '@/hooks/use-providers';
import { useSampleCounts } from '@/hooks/use-samples';
import { entryKey, entryTopic, type CalendarEntry } from '@/lib/calendar';
import { DEFAULT_FORMAT_ID, getFormat } from '@/lib/formats';
import { PROVIDERS } from '@/lib/generate/screen-constants';
import { requestPost, toSavePayload } from '@/lib/generate/screen-request';
import { postsStore, savePost } from '@/lib/post-store';
import { prepareEntry } from '@/lib/prepare/prepare-entry';
import { createPrepareQueue, type PrepareItem } from '@/lib/prepare/queue';
import { refreshInbox } from '@/lib/use-nav-badges';
import { requestPlan } from '@/screens/Calendario/publicacao-client';

export const prepareQueue = createPrepareQueue(() => void refreshInbox());

const NONE: PrepareItem[] = [];

export function usePrepareItems(): PrepareItem[] {
  return useSyncExternalStore(prepareQueue.subscribe, prepareQueue.getSnapshot, () => NONE);
}

/** Põe um dia do calendário na fila: arte, legenda e horário sugerido. Nada é agendado sem a aprovação do dono. */
export function usePrepare(): (entry: CalendarEntry) => void {
  const brand = useBrand();
  const available = useProviders();
  const samples = useSampleCounts();

  return useCallback(
    (entry: CalendarEntry) => {
      const { date, slot } = entry;
      const key = entryKey(date, slot);
      const titulo = entryTopic(entry) || entry.objetivo || 'Post do calendário';
      const format = getFormat(DEFAULT_FORMAT_ID)!;

      const run = () =>
        prepareEntry(
          {
            async hasPost() {
              await postsStore.refresh();
              const { status, data } = postsStore.getSnapshot();
              if (status !== 'ready') throw new Error('Não foi possível conferir os posts salvos. Verifique a conexão.');
              return key in data;
            },
            async generate() {
              const { data, blob } = await requestPost(
                {
                  topic: titulo,
                  objetivo: entry.objetivo,
                  entry,
                  provider: PROVIDERS.find((p) => available[p.id])?.id ?? 'openai',
                  format,
                  artMode: samples.feed + samples.story > 0 ? 'referencias' : 'template',
                  brand
                },
                new AbortController().signal,
                () => {}
              );
              return () => savePost(toSavePayload(data, format, entry, blob));
            },
            async markGenerated() {
              await calendarStore.refresh();
              const current = calendarStore.getSnapshot().data.find((e) => e.date === date && e.slot === slot);
              return current?.status === 'pendente' ? setEntryStatus(current, 'gerado') : null;
            },
            requestPlan: async () => (await requestPlan(date, slot)).quandoTexto
          },
          entry
        );

      void prepareQueue.add({ date, slot, titulo, run });
    },
    [brand, available, samples]
  );
}
