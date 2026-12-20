'use client';

import { useEffect, useState } from 'react';
import { HINT } from '@/styles/conta';
import { FORMAT_KIND_LABELS, layoutsFor } from '@/lib/brand';
import type { SamplePreviewProps } from './types';

// Prévia do post dentro do par Feed/Story: ocupa a largura da coluna (a proporção vem do style).
const SAMPLE = 'block w-full max-w-none border border-line rounded-lg aspect-[4/5] object-cover bg-accent-wash';

/** Arte de exemplo montada com a identidade salva, para a pessoa ver o resultado do aprendizado. */
export default function SamplePreview({ brand, formato, kind }: SamplePreviewProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const key = JSON.stringify(brand);

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | null = null;

    fetch('/api/og', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        formato,
        layout: layoutsFor(brand, kind)[0].tipo,
        eyebrow: 'DATA COMEMORATIVA',
        titulo: 'Seu título com **destaque**',
        subtitulo: 'Frase de apoio que reforça a mensagem da marca.',
        itens: ['Primeiro item', 'Segundo item', 'Terceiro item'],
        cta: brand.cta,
        brand
      }),
      signal: controller.signal
    })
      .then(async (res) => {
        if (!res.ok) throw new Error();
        objectUrl = URL.createObjectURL(await res.blob());
        setUrl(objectUrl);
        setFailed(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
    // brand é lido pela chave serializada para não refazer a prévia à toa
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const ratio = kind === 'story' ? '9 / 16' : '4 / 5';
  if (failed) return <p className={HINT}>Não foi possível montar a prévia agora.</p>;
  if (!url) return <div className={`${SAMPLE} animate-[pulse_1.2s_ease-in-out_infinite]`} style={{ aspectRatio: ratio }} aria-busy="true" />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={SAMPLE}
      style={{ aspectRatio: ratio }}
      src={url}
      alt={`Arte de exemplo de ${FORMAT_KIND_LABELS[kind].toLowerCase()} com a identidade visual salva`}
    />
  );
}
