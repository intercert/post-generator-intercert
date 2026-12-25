'use client';

import Link from 'next/link';
import { useState } from 'react';
import CopyButton from '@/components/ui/CopyButton';
import { PIECE_KIND_LABEL } from '@/lib/agents/funnel-types';
import { createPostHref } from '@/lib/agents/order-output';
import { BTN_QUIET_SM } from '@/styles/painel';
import type { PieceListProps } from './types';

const LINK = `${BTN_QUIET_SM} no-underline`;

/** As peças do funil aprovado: uma a uma, o dono pede o roteiro (vídeo nos Reels, foto no resto). */
export default function PieceList({ pieces, writingId, busy, onWrite }: PieceListProps) {
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <ul className="mt-2 flex flex-col">
      {pieces.map((piece) => {
        const { roteiro } = piece;
        const open = openId === piece.id;
        const kind = piece.tipo === 'reel' ? 'vídeo' : 'foto';
        return (
          <li key={piece.id} className="border-t border-line py-2 text-[0.8125rem]">
            <p className="text-[0.75rem] text-muted">
              Dia {piece.dia} · {PIECE_KIND_LABEL[piece.tipo]}
            </p>
            <p className="font-semibold">{piece.titulo}</p>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {roteiro?.tipo === 'video' ? (
                <Link className={LINK} href={`/?modo=roteiro&id=${roteiro.videoId}`}>
                  Abrir roteiro
                </Link>
              ) : null}
              {roteiro?.tipo === 'foto' ? (
                <>
                  <button type="button" className={BTN_QUIET_SM} aria-expanded={open} onClick={() => setOpenId(open ? null : piece.id)}>
                    {open ? 'Fechar' : 'Ver roteiro'}
                  </button>
                  <Link className={LINK} href={createPostHref({ tema: piece.tema, titulo: piece.titulo })}>
                    Criar a arte
                  </Link>
                </>
              ) : null}
              {!roteiro || open ? (
                <button type="button" className={BTN_QUIET_SM} disabled={busy} onClick={() => onWrite(piece.id)}>
                  {writingId === piece.id ? 'Escrevendo…' : roteiro ? 'Refazer' : `Roteiro de ${kind}`}
                </button>
              ) : null}
            </div>
            {open && roteiro?.texto ? (
              <div className="mt-2 flex flex-col items-start gap-2">
                <p className="whitespace-pre-wrap">{roteiro.texto}</p>
                <CopyButton text={roteiro.texto} label="Copiar roteiro" />
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
