'use client';

import { useMemo, useState } from 'react';
import { FIELDS, FIELD_HINT, HINT, INPUT, LABEL, MODAL_BTN_PRIMARY, btn } from '@/styles/conta';
import Modal from '@/components/ui/Modal';
import { cn } from '@/lib/utils';
import { entryKey, formatDay, parseCalendarText } from '@/lib/calendar';
import { TEXTAREA, LABEL_PLAIN, CALLOUT, ordinal } from '../../shared';
import type { ImportDialogProps } from './types';

const MONO = '[font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace] text-[0.8125rem] leading-[1.5]';

export default function ImportDialog({
  defaultYear,
  existingKeys,
  onImport,
  onClose
}: ImportDialogProps) {
  const [text, setText] = useState('');
  const [year, setYear] = useState(String(defaultYear));

  const parsed = useMemo(() => {
    const y = Number(year);
    if (!text.trim() || !Number.isInteger(y) || y < 2000 || y > 2100) return null;
    return parseCalendarText(text, y);
  }, [text, year]);

  const replaced = parsed ? parsed.entries.filter((e) => existingKeys.has(entryKey(e.date, e.slot))).length : 0;

  return (
    <Modal
      title="Importar dias de um texto"
      description="Cole a lista do mês e confira o resultado antes de importar. Uma data repetida vira o 2º post do dia."
      onClose={onClose}
      footer={
        <>
          <span className="flex-1" />
          <button
            type="button"
            className={btn('primary', MODAL_BTN_PRIMARY)}
            disabled={!parsed || parsed.entries.length === 0}
            onClick={() => parsed && onImport(parsed.entries)}
          >
            {parsed && parsed.entries.length > 0 ? `Importar ${parsed.entries.length} dias` : 'Importar'}
          </button>
        </>
      }
    >
      <div className={FIELDS}>
        <div>
          <label htmlFor="i-text" className={LABEL}>
            Texto do calendário
          </label>
          <p className={FIELD_HINT}>
            Cada dia começa com a data, como &ldquo;15 de outubro&rdquo;. Depois de <code className={MONO}>-&gt;</code> vem o
            objetivo, e as datas comemorativas ficam nas linhas de baixo.
          </p>
          <textarea
            id="i-text"
            className={cn(INPUT, TEXTAREA, MONO)}
            rows={9}
            value={text}
            placeholder={'15 de outubro -> postar para engajamento\nDia do professor\n\n16 de outubro -> vínculo com nossa empresa\nDia da ciência e tecnologia'}
            onChange={(e) => setText(e.target.value)}
          />
        </div>

        <div>
          <label htmlFor="i-year" className={LABEL}>
            Ano
          </label>
          <input
            id="i-year"
            className={cn(INPUT, 'block max-w-[8rem]')}
            type="number"
            min={2000}
            max={2100}
            value={year}
            onChange={(e) => setYear(e.target.value)}
          />
          <p className={HINT}>O texto não traz o ano, então ele vem daqui.</p>
        </div>

        {parsed && parsed.entries.length > 0 && (
          <div>
            <h3 className={LABEL_PLAIN}>O que será importado ({parsed.entries.length})</h3>
            <ul className="flex flex-col gap-2 mt-2 max-h-[260px] overflow-y-auto">
              {parsed.entries.map((e) => (
                <li
                  key={entryKey(e.date, e.slot)}
                  className="grid grid-cols-[8.5rem_minmax(0,1fr)_auto] items-start gap-x-3.5 gap-y-1 px-3 py-2.5 border border-line rounded-lg bg-surface [@media(max-width:519px)]:grid-cols-[minmax(0,1fr)_auto]"
                >
                  <strong>
                    {formatDay(e.date)}
                    {e.slot > 1 && <small className="block mt-0.5 text-[0.75rem] font-[650] text-muted">{ordinal(e.slot)} post</small>}
                  </strong>
                  <div className="grid gap-px min-w-0 [@media(max-width:519px)]:col-[1/-1]">
                    <span>{e.objetivo || 'Sem objetivo informado'}</span>
                    <small className="text-muted">{e.ocasioes.join(', ') || 'Sem datas comemorativas'}</small>
                  </div>
                  {existingKeys.has(entryKey(e.date, e.slot)) && (
                    <em className="px-2 py-px rounded-[999px] bg-danger-wash text-danger text-[0.8125rem] not-italic font-[650]">Substitui</em>
                  )}
                </li>
              ))}
            </ul>
            {replaced > 0 && (
              <p className={HINT}>
                {replaced} {replaced === 1 ? 'dia já existe e será substituído' : 'dias já existem e serão substituídos'}.
              </p>
            )}
          </div>
        )}

        {parsed && parsed.problems.length > 0 && (
          <div className={CALLOUT} role="note">
            <strong>Avisos</strong>
            <ul className="mt-1.5 pl-5 list-disc">
              {parsed.problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        )}

        {parsed && parsed.entries.length === 0 && (
          <p className={HINT}>Não encontrei nenhuma data nesse texto. Cada dia precisa começar com algo como &ldquo;15 de outubro&rdquo;.</p>
        )}
      </div>
    </Modal>
  );
}
