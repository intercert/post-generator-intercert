'use client';

// Leva a arte e a legenda do pipeline para um dia do Calendário, onde se publica ou agenda.
import { HINT } from '@/app/_agencia/ui';
import PlaceInCalendar from '@/app/estrategia/PlaceInCalendar';
import type { Slot } from '@/lib/calendar';
import { DEFAULT_NETWORK, getNetwork } from '@/lib/formats';
import { closestFormat, pipelineDay } from '@/lib/handoff/planning';
import { coverToPng } from '@/lib/image-tools';
import type { PipelineView } from '@/lib/pipeline/types';
import { savePost } from '@/lib/post-store';

async function sizeOf(src: string): Promise<{ width: number; height: number }> {
  const img = new Image();
  img.src = src;
  await img.decode();
  return { width: img.naturalWidth, height: img.naturalHeight };
}

export default function CalendarStep({ pipeline, post }: { pipeline: PipelineView; post: PipelineView['postagem'] }) {
  const image = pipeline.imagem.imagem;

  async function attach(date: string, slot: Slot): Promise<string | null> {
    const { width, height } = await sizeOf(image!);
    const format = closestFormat(getNetwork(DEFAULT_NETWORK).formats, width, height);
    return savePost({
      date,
      slot,
      titulo: pipeline.titulo,
      layout: 'cartao',
      formatId: format.id,
      legenda: post.legenda,
      usedProvider: '',
      imageProvider: 'Pipeline',
      imageWarning: '',
      imagePrompt: pipeline.imagem.prompt,
      imageJson: '',
      postPrompt: '',
      postJson: '',
      brandJson: '',
      image: await coverToPng(image!, format.width, format.height)
    });
  }

  return (
    <div className="flex flex-col items-start gap-1.5">
      <p className={HINT}>
        {image
          ? 'Próximo passo: a arte e a legenda vão junto para o dia escolhido; publicar ou agendar é no Calendário.'
          : 'Próximo passo: ainda sem imagem, só o tema e a legenda vão para o dia. Gere a imagem no passo 1 para levar o post pronto.'}
      </p>
      <PlaceInCalendar
        // Com a arte, a legenda vai no próprio post
        draft={pipelineDay(pipeline.titulo, image ? { ...post, legenda: '' } : post)}
        attachPost={image ? attach : undefined}
      />
    </div>
  );
}
