'use client';

import type { ArtImageProps } from './types';

/** Fundo da miniatura: a imagem real quando a Meta deu o endereço (some se ele expirar), senão o degradê do tom. */
export default function ArtImage({ url }: ArtImageProps) {
  if (!url) return null;
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={url}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full rounded-[inherit] object-cover"
        onError={(e) => (e.currentTarget.style.display = 'none')}
      />
      <span aria-hidden="true" className="absolute inset-0 rounded-[inherit] bg-[linear-gradient(to_top,rgba(0,0,0,.6),transparent_60%)]" />
    </>
  );
}
