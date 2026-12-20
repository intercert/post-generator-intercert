'use client';

import { useId } from 'react';

/** Marca do InterCert Studio: três hexágonos com o funil no vão. O vão é recortado por máscara, sobre qualquer fundo. */
export default function Marca() {
  const id = useId();
  return (
    <div className="flex items-center gap-3 text-ink">
      <svg aria-hidden="true" viewBox="42 10 660 660" className="size-14 flex-none">
        <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="720" height="720">
          <rect width="720" height="720" fill="#fff" />
          <path transform="translate(278 266) rotate(-29)" d="M-134,0H134L26,150V212L-26,232V150Z" fill="#000" stroke="#000" strokeWidth="46" strokeLinejoin="round" />
        </mask>
        <path d="M350,164L277,290.4L131,290.4L58,164L131,37.6L277,37.6ZM355,514L282,640.4L136,640.4L63,514L136,387.6L282,387.6ZM670,338L597,464.4L451,464.4L378,338L451,211.6L597,211.6Z" fill="currentColor" stroke="currentColor" strokeWidth="16" strokeLinejoin="round" mask={`url(#${id})`} />
        <g transform="translate(278 266) rotate(-29)" fill="#FF6B1A" stroke="#FF6B1A" strokeWidth="10" strokeLinejoin="round">
          <path d="M-134,0H134L101.5,46H-101.5Z" />
          <path d="M-88.8,64H88.8L56.2,110H-56.2Z" />
          <path d="M-43.5,128H43.5L26,150V212L-26,232V150Z" />
        </g>
      </svg>
      <span className="font-display text-[1.375rem] font-bold tracking-[-0.01em]">
        InterCert <span className="font-normal text-[#FF6B1A]">Studio</span>
      </span>
    </div>
  );
}
