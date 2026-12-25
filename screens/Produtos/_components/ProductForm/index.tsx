'use client';

import { useState, type FormEvent } from 'react';
import type { ProductData } from '@/lib/products/chat';
import { BTN_PRIMARY, BTN_QUIET, ERROR_BOX, INPUT, LABEL } from '@/styles/painel';
import type { ProductFormProps } from './types';

const FIELD = 'flex min-w-0 flex-col gap-1.5';
const WIDE = 'col-span-full';

const EMPTY: ProductData = { nome: '', tipo: 'produto', descricao: '', preco: '', publico: '', regras: '' };

/** Ficha do produto ou serviço: é dela que os agentes tiram preço e regras. */
export default function ProductForm({ initial = EMPTY, submitLabel, onSubmit, onCancel }: ProductFormProps) {
  const [data, setData] = useState<ProductData>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (key: keyof ProductData) => (e: { target: { value: string } }) => setData((d) => ({ ...d, [key]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSubmit(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar.');
    }
    setBusy(false);
  }

  return (
    <form className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,320px),1fr))] gap-x-4 gap-y-3" onSubmit={submit}>
      <label className={FIELD}>
        <span className={LABEL}>Nome</span>
        <input className={INPUT} value={data.nome} onChange={set('nome')} maxLength={120} required />
      </label>
      <label className={FIELD}>
        <span className={LABEL}>Tipo</span>
        <select className={INPUT} value={data.tipo} onChange={set('tipo')}>
          <option value="produto">Produto</option>
          <option value="servico">Serviço</option>
        </select>
      </label>
      <label className={FIELD}>
        <span className={LABEL}>Preço e condições</span>
        <input className={INPUT} value={data.preco} onChange={set('preco')} maxLength={120} />
      </label>
      <label className={FIELD}>
        <span className={LABEL}>Público</span>
        <input className={INPUT} value={data.publico} onChange={set('publico')} maxLength={500} />
      </label>
      <label className={`${FIELD} ${WIDE}`}>
        <span className={LABEL}>Descrição</span>
        <textarea className={INPUT} rows={3} value={data.descricao} onChange={set('descricao')} maxLength={2000} />
      </label>
      <label className={`${FIELD} ${WIDE}`}>
        <span className={LABEL}>Regras (cupom, prazos, o que não prometer)</span>
        <textarea className={INPUT} rows={3} value={data.regras} onChange={set('regras')} maxLength={2000} />
      </label>
      {error ? (
        <p className={`${ERROR_BOX} ${WIDE}`} role="alert">
          {error}
        </p>
      ) : null}
      <div className={`flex flex-wrap items-center gap-2 ${WIDE}`}>
        <button type="submit" className={BTN_PRIMARY} disabled={busy}>
          {busy ? 'Salvando…' : submitLabel}
        </button>
        <button type="button" className={BTN_QUIET} onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
