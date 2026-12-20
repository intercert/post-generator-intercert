'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { buildCommands, filterCommands, moveIndex, type Command } from '@/lib/nav';
import { logout } from '@/lib/session';
import { useDemoMode } from '@/hooks/use-demo';
import { useTheme } from '@/hooks/use-theme';
import { ICON_SPARKLE, NAV_ICONS } from '@/components/ui/NavIcons';
import type { CommandPaletteProps } from './types';

/**
 * A paleta é um <dialog> modal, centrado no topo. `relative z-1` é herança do CSS antigo da casca
 * (por isso `relative` e não a posição fixa do navegador).
 */
const DIALOG =
  'relative z-1 w-[min(672px,calc(100vw_-_32px))] mt-[14vh] mx-auto mb-auto p-0 border border-line rounded-3xl bg-palette-bg [backdrop-filter:blur(24px)] shadow-(--shadow-float) text-ink backdrop:bg-[rgba(0,0,0,0.55)] [@media(max-width:639px)]:mt-[8vh]';
/** `-outline-offset-3!` porque o `:focus-visible` global (fora de camada) fixa o recuo em 2px. */
const INPUT_FIELD =
  'block w-full flex-1 py-[18px] pr-[22px] pl-0 border-0 bg-transparent text-ink text-[1.0625rem] focus-visible:-outline-offset-3!';
const OPTION =
  'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-muted cursor-pointer data-active:bg-surface-variant data-active:text-ink';

/**
 * Paleta ⌘K: vai a uma tela ou aciona um atalho (trocar tema, sair), filtrando pelo que a pessoa digita.
 * Só navegação e atalhos; não chama IA. Aberta como <dialog> modal: o foco fica preso e Esc fecha.
 */
export default function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const router = useRouter();
  const { toggle } = useTheme();
  const { demo, setDemo } = useDemoMode();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);

  const commands = useMemo(() => buildCommands(), []);
  const results = useMemo(() => filterCommands(commands, query), [commands, query]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      inputRef.current?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function close() {
    setQuery('');
    setActive(0);
    onClose();
  }

  function run(command: Command | undefined) {
    if (!command) return;
    close();
    if (command.href) router.push(command.href);
    else if (command.action === 'tema') toggle();
    else if (command.action === 'exemplo') setDemo(!demo);
    else if (command.action === 'sair') void logout();
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => moveIndex(i, e.key === 'ArrowDown' ? 1 : -1, results.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      run(results[active]);
    }
  }

  return (
    <dialog ref={dialogRef} className={DIALOG} aria-label="Paleta de comandos" onClose={close} onClick={(e) => e.target === dialogRef.current && close()}>
      <div onKeyDown={onKeyDown}>
        <div className="flex items-center gap-3 pl-[22px] pr-[18px] border-b border-line">
          <span className="inline-flex text-accent-text" aria-hidden="true">
            {ICON_SPARKLE}
          </span>
        <input
          ref={inputRef}
          className={INPUT_FIELD}
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={results[active] ? `${listId}-${results[active].id}` : undefined}
          aria-label="Buscar uma tela ou um atalho"
          placeholder="Ir para uma tela ou buscar…"
          autoComplete="off"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
        />
          <kbd>Esc</kbd>
        </div>
        <ul id={listId} className="max-h-[min(52vh,420px)] p-2 overflow-y-auto" role="listbox">
          {results.map((command, index) => (
            <li
              key={command.id}
              id={`${listId}-${command.id}`}
              role="option"
              className={OPTION}
              aria-selected={index === active}
              data-active={index === active || undefined}
              onMouseEnter={() => setActive(index)}
              onClick={() => run(command)}
            >
              <span className="grid flex-none place-items-center w-5">{NAV_ICONS[command.id] ?? ICON_SPARKLE}</span>
              <span className="flex-1 font-medium">{command.label}</span>
              <small className="text-muted font-mono text-[0.75rem] tracking-[0.04em]">{command.hint ?? command.group}</small>
            </li>
          ))}
          {results.length === 0 && <li className="px-3.5 py-[18px] text-muted">Nada encontrado para “{query}”.</li>}
        </ul>
        <footer className="flex gap-[18px] px-[22px] py-2.5 border-t border-line text-muted text-[0.75rem] [&_kbd]:mr-1 [@media(max-width:639px)]:hidden">
          <span><kbd>↑</kbd><kbd>↓</kbd> navegar</span>
          <span><kbd>↵</kbd> selecionar</span>
          <span><kbd>Esc</kbd> fechar</span>
        </footer>
      </div>
    </dialog>
  );
}
