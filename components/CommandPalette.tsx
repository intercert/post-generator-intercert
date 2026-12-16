'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { buildCommands, filterCommands, moveIndex, type Command } from '@/lib/nav';
import { logout } from '@/lib/session';
import { useDemoMode } from '@/lib/use-demo';
import { useTheme } from '@/lib/use-theme';
import { ICON_SPARKLE, NAV_ICONS } from '@/components/nav-icons';

/**
 * Paleta ⌘K: vai a uma tela ou aciona um atalho (trocar tema, sair), filtrando pelo que a pessoa digita.
 * Só navegação e atalhos; não chama IA. Aberta como <dialog> modal: o foco fica preso e Esc fecha.
 */
export default function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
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
    <dialog ref={dialogRef} className="cmdk" aria-label="Paleta de comandos" onClose={close} onClick={(e) => e.target === dialogRef.current && close()}>
      <div className="cmdk-box" onKeyDown={onKeyDown}>
        <div className="cmdk-head">
          <span className="cmdk-spark" aria-hidden="true">
            {ICON_SPARKLE}
          </span>
        <input
          ref={inputRef}
          className="cmdk-input"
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
        <ul id={listId} className="cmdk-list" role="listbox">
          {results.map((command, index) => (
            <li
              key={command.id}
              id={`${listId}-${command.id}`}
              role="option"
              aria-selected={index === active}
              data-active={index === active || undefined}
              onMouseEnter={() => setActive(index)}
              onClick={() => run(command)}
            >
              <span className="cmdk-icon">{NAV_ICONS[command.id] ?? ICON_SPARKLE}</span>
              <span className="cmdk-label">{command.label}</span>
              <small>{command.hint ?? command.group}</small>
            </li>
          ))}
          {results.length === 0 && <li className="cmdk-empty">Nada encontrado para “{query}”.</li>}
        </ul>
        <footer className="cmdk-foot">
          <span><kbd>↑</kbd><kbd>↓</kbd> navegar</span>
          <span><kbd>↵</kbd> selecionar</span>
          <span><kbd>Esc</kbd> fechar</span>
        </footer>
      </div>
    </dialog>
  );
}
