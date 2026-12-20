'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { MODAL, MODAL_BODY, MODAL_FOOT, MODAL_FORM, MODAL_HEAD, MODAL_TITLE } from '@/components/styles';

interface Props {
  title: string;
  description?: string;
  onClose: () => void;
  /** Se informado, o conteúdo vira um formulário e o rodapé pode ter botão submit. */
  onSubmit?: (e: React.FormEvent) => void;
  footer: ReactNode;
  children: ReactNode;
}

/**
 * Rodapé: no celular os botões dividem a linha e o primário vai para a primeira. Os botões vêm de quem usa o componente
 * e hoje levam as classes `btn` e `btn-primary`, por isso o seletor delas aqui (com `!`, porque essas classes são CSS fora de camada).
 */
const MODAL_FOOT_LEGACY = cn(
  MODAL_FOOT,
  '[@media(max-width:639px)]:[&_.btn]:grow! [@media(max-width:639px)]:[&_.btn]:px-2! [@media(max-width:639px)]:[&_.btn]:py-2.5! [@media(max-width:639px)]:[&_.btn]:text-[0.9375rem]! [@media(max-width:639px)]:[&_.btn-primary]:basis-full! [@media(max-width:639px)]:[&_.btn-primary]:-order-1!'
);

/** Janela modal sobre <dialog>: foco preso, Esc fecha, fundo escurecido. */
export default function Modal({ title, description, onClose, onSubmit, footer, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  // Guardado uma vez só: depois de aberta, o foco já está dentro da janela
  const openerRef = useRef<Element | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    openerRef.current ??= document.activeElement;
    const opener = openerRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    // Ao fechar, o foco volta para quem abriu a janela
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);

  // Só fecha pelo fundo se o clique começou nele; selecionar texto e soltar fora não deve fechar.
  const pressedBackdrop = useRef(false);

  const inner = (
    <>
      <header className={cn(MODAL_HEAD, 'flex items-start justify-between gap-4')}>
        <div>
          <h2 className={MODAL_TITLE}>{title}</h2>
          {description && <p className="mt-1 text-[0.875rem] text-muted">{description}</p>}
        </div>
        <button type="button" className="grid flex-none place-items-center size-9 -mt-1 -mr-2 rounded-[10px] bg-transparent text-muted cursor-pointer [transition:background-color_120ms,color_120ms] hover:bg-accent-wash hover:text-ink" onClick={onClose} aria-label="Fechar">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </header>
      <div className={MODAL_BODY}>{children}</div>
      <footer className={MODAL_FOOT_LEGACY}>{footer}</footer>
    </>
  );

  return (
    <dialog
      ref={ref}
      className={MODAL}
      aria-label={title}
      onMouseDown={(e) => {
        pressedBackdrop.current = e.target === ref.current;
      }}
      onClick={(e) => {
        if (pressedBackdrop.current && e.target === ref.current) onClose();
      }}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      {onSubmit ? (
        <form className={MODAL_FORM} onSubmit={onSubmit} noValidate>
          {inner}
        </form>
      ) : (
        <div className={MODAL_FORM}>{inner}</div>
      )}
    </dialog>
  );
}
