'use client';

// Liga o "Preparar" ao que o app já faz no Criar post (mesma geração e mesma gravação) e à fila que o sino mostra.
import { useCallback, useSyncExternalStore } from 'react';
import { brandStore } from '@/hooks/use-brand';
import { calendarStore, setEntryStatus } from '@/hooks/use-calendar';
import { useProviders } from '@/hooks/use-providers';
import { samplesStore } from '@/hooks/use-samples';
import { DEFAULT_BRAND } from '@/lib/brand';
import { entryKey, entryTopic, type CalendarEntry } from '@/lib/calendar';
import { DEFAULT_FORMAT_ID, getFormat } from '@/lib/formats';
import { PROVIDERS } from '@/lib/generate/screen-constants';
import { requestPost, toSavePayload } from '@/lib/generate/screen-request';
import { postsStore, savePost } from '@/lib/post-store';
import { isStoryFormat } from '@/lib/publishing/constants';
import { approvedDays, type ApprovedResult } from '@/lib/prepare/approved';
import { formatOfEntry, prepareEntry } from '@/lib/prepare/prepare-entry';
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
  const available = useProviders();

  return useCallback(
    (entry: CalendarEntry) => {
      const { date, slot } = entry;
      const key = entryKey(date, slot);
      const titulo = entryTopic(entry) || entry.objetivo || 'Post do calendário';
      const format = getFormat(formatOfEntry(entry) === 'story' ? 'instagram-story' : DEFAULT_FORMAT_ID)!;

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
              // Lidos na hora: a aprovação pode sair de uma tela que ainda não tinha carregado a marca
              await Promise.all([brandStore.refresh(), samplesStore.refresh()]);
              const brand = brandStore.getSnapshot();
              if (brand.status !== 'ready') throw new Error('Não foi possível ler a identidade visual. Tente de novo.');
              const samples = samplesStore.getSnapshot().data;
              const { data, blob } = await requestPost(
                {
                  topic: titulo,
                  objetivo: entry.objetivo,
                  entry,
                  provider: PROVIDERS.find((p) => available[p.id])?.id ?? 'openai',
                  format,
                  artMode: samples.feed + samples.story > 0 ? 'referencias' : 'template',
                  brand: brand.data ?? DEFAULT_BRAND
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
            isStoryPost: () => isStoryFormat(postsStore.getSnapshot().data[key]?.formatId ?? ''),
            requestPlan: async () => (await requestPlan(date, slot)).quandoTexto
          },
          entry
        );

      void prepareQueue.add({ date, slot, titulo, run });
    },
    [available]
  );
}

/** Depois de aprovar em Aprovações: prepara cada sugestão aprovada. Devolve quantas entraram na fila. */
export function usePrepareApproved(): (results: ApprovedResult[]) => Promise<number> {
  const prepare = usePrepare();

  return useCallback(
    async (results: ApprovedResult[]) => {
      const days = approvedDays(results);
      if (days.length === 0) return 0;
      await calendarStore.refresh();
      const entries = calendarStore.getSnapshot().data;
      const found = days.flatMap((d) => entries.filter((e) => e.date === d.date && e.slot === d.slot));
      found.forEach(prepare);
      return found.length;
    },
    [prepare]
  );
}
