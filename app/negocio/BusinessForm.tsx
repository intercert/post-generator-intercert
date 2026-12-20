'use client';

import { useEffect, useState, type ReactNode } from 'react';
import ComeceAqui, { ProximoPasso } from '@/components/ComeceAqui';
import { CARD, EYEBROW, FIELD, FIELD_INPUT, HINT, LABEL, PAGE, btn } from '@/app/_agencia/ui';
import { TOUCH } from '@/app/estrategia/touch';
import { apiJson, jsonRequest } from '@/lib/api-client';
import { BUSINESS_LIMITS as L, EMPTY_BUSINESS, type BusinessProfile } from '@/lib/business/types';

const H2 = 'font-display text-[1.25rem] font-semibold';
const ROW = 'flex flex-wrap items-end gap-3';

const messageOf = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);

function Field({ label, children, grow = 'flex-1 basis-[220px]' }: { label: string; children: ReactNode; grow?: string }) {
  return (
    <label className={`${FIELD} ${grow}`}>
      <span className={LABEL}>{label}</span>
      {children}
    </label>
  );
}

interface RowsProps<T> {
  title: string;
  hint: string;
  add: string;
  items: T[];
  max: number;
  empty: T;
  onChange: (items: T[]) => void;
  render: (item: T, change: (patch: Partial<T>) => void) => ReactNode;
}

/** Lista de linhas com "Adicionar" e "Remover". */
function Rows<T>({ title, hint, add, items, max, empty, onChange, render }: RowsProps<T>) {
  return (
    <section className={`${CARD} gap-3`}>
      <h2 className={H2}>{title}</h2>
      <p className={HINT}>{hint}</p>
      {items.map((item, i) => (
        <div key={i} className={ROW}>
          {render(item, (patch) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x))))}
          <button type="button" className={btn('danger', 'sm')} onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label={`Remover a linha ${i + 1} de ${title}`}>
            Remover
          </button>
        </div>
      ))}
      <button type="button" className={`${btn('quiet', 'sm')} self-start`} disabled={items.length >= max} onClick={() => onChange([...items, empty])}>
        {add}
      </button>
    </section>
  );
}

export default function BusinessForm() {
  const [ficha, setFicha] = useState<BusinessProfile | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  // Sobe a cada ficha salva, para o "Comece por aqui" ler de novo
  const [savedCount, setSavedCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    apiJson<{ ficha: BusinessProfile }>('/api/negocio')
      .then((data) => {
        if (!cancelled) setFicha({ ...EMPTY_BUSINESS, ...data.ficha });
      })
      .catch((e: unknown) => {
        if (!cancelled) setLoadError(messageOf(e, 'Não foi possível ler a ficha.'));
      });
    return () => {
      cancelled = true;
    };
  }, [retry]);

  const set = (patch: Partial<BusinessProfile>) => {
    setNotice(null);
    setFicha((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  async function save() {
    if (!ficha) return;
    setSaving(true);
    setNotice(null);
    try {
      const data = await apiJson<{ ficha: BusinessProfile }>('/api/negocio', jsonRequest('PUT', { ficha }));
      setFicha(data.ficha);
      setSavedCount((n) => n + 1);
      setNotice({ ok: true, text: 'Ficha salva. As próximas gerações já usam estas informações.' });
    } catch (e) {
      setNotice({ ok: false, text: messageOf(e, 'Não foi possível salvar a ficha.') });
    } finally {
      setSaving(false);
    }
  }

  const area = (label: string, key: 'canais' | 'publico' | 'diferenciais' | 'nuncaDizer', placeholder: string) => (
    <Field label={label} grow="w-full">
      <textarea className={FIELD_INPUT} rows={3} maxLength={L.texto} placeholder={placeholder} value={ficha?.[key] ?? ''} onChange={(e) => set({ [key]: e.target.value })} />
    </Field>
  );

  return (
    <div className={`${PAGE} ${TOUCH}`}>
      <header className="flex flex-col gap-1">
        <p className={EYEBROW}>Criar</p>
        <h1 className="font-display text-[1.75rem] font-semibold">Ficha do negócio</h1>
        <p className={HINT}>Preencha uma vez: os textos, roteiros, estratégias, funis e pesquisas passam a usar estes dados. Todos os campos são opcionais.</p>
      </header>

      <ComeceAqui atual="ficha" versao={savedCount} />

      {!ficha && loadError && (
        <div className={`${CARD} items-start gap-2`} role="alert">
          <p>{loadError}</p>
          <button
            type="button"
            className={btn('primary', 'sm')}
            onClick={() => {
              setLoadError(null);
              setRetry((n) => n + 1);
            }}
          >
            Tentar de novo
          </button>
        </div>
      )}
      {!ficha && !loadError && <p role="status">Carregando a ficha…</p>}

      {ficha && (
        <form
          className="flex flex-col gap-6"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <Rows
            title="Produtos e serviços"
            hint="Nome e preço como você quer que apareça (ex.: R$ 150)."
            add="Adicionar produto ou serviço"
            items={ficha.produtos}
            max={L.produtos}
            empty={{ nome: '', preco: '' }}
            onChange={(produtos) => set({ produtos })}
            render={(p, change) => (
              <>
                <Field label="Nome">
                  <input className={FIELD_INPUT} maxLength={L.nome} value={p.nome} onChange={(e) => change({ nome: e.target.value })} />
                </Field>
                <Field label="Preço" grow="basis-[160px]">
                  <input className={FIELD_INPUT} maxLength={L.preco} value={p.preco} onChange={(e) => change({ preco: e.target.value })} />
                </Field>
              </>
            )}
          />
          <Rows
            title="Descontos vigentes"
            hint="Depois da validade o desconto deixa de ser usado. Sem data, ele vale até você remover."
            add="Adicionar desconto"
            items={ficha.descontos}
            max={L.descontos}
            empty={{ descricao: '', validade: '' }}
            onChange={(descontos) => set({ descontos })}
            render={(d, change) => (
              <>
                <Field label="Desconto e condição">
                  <input className={FIELD_INPUT} maxLength={L.descricao} placeholder="10% na renovação antecipada" value={d.descricao} onChange={(e) => change({ descricao: e.target.value })} />
                </Field>
                <Field label="Válido até" grow="basis-[170px]">
                  <input type="date" className={FIELD_INPUT} value={d.validade} onChange={(e) => change({ validade: e.target.value })} />
                </Field>
              </>
            )}
          />
          <section className={`${CARD} gap-3`}>
            <h2 className={H2}>Sobre o negócio</h2>
            <Field label="Link do site" grow="w-full">
              <input className={FIELD_INPUT} maxLength={L.site} inputMode="url" placeholder="https://" value={ficha.site} onChange={(e) => set({ site: e.target.value })} />
            </Field>
            {area('Canais de atendimento', 'canais', 'WhatsApp, loja física, telefone…')}
            {area('Público', 'publico', 'Quem compra de você')}
            {area('Diferenciais', 'diferenciais', 'Por que escolher a sua empresa')}
            {area('O que nunca dizer', 'nuncaDizer', 'Promessas, palavras ou assuntos proibidos')}
          </section>
          <Rows
            title="Dúvidas e objeções comuns"
            hint="O que o cliente costuma perguntar ou alegar, e a sua resposta."
            add="Adicionar dúvida"
            items={ficha.duvidas}
            max={L.duvidas}
            empty={{ pergunta: '', resposta: '' }}
            onChange={(duvidas) => set({ duvidas })}
            render={(q, change) => (
              <>
                <Field label="Dúvida ou objeção">
                  <input className={FIELD_INPUT} maxLength={L.pergunta} value={q.pergunta} onChange={(e) => change({ pergunta: e.target.value })} />
                </Field>
                <Field label="Resposta">
                  <textarea className={FIELD_INPUT} rows={2} maxLength={L.resposta} value={q.resposta} onChange={(e) => change({ resposta: e.target.value })} />
                </Field>
              </>
            )}
          />
          <div className={ROW}>
            <button type="submit" className={btn('primary')} disabled={saving}>
              {saving ? 'Salvando…' : 'Salvar ficha'}
            </button>
            {notice && (
              <p role={notice.ok ? 'status' : 'alert'} className={notice.ok ? HINT : 'text-danger text-[0.875rem]'}>
                {notice.text}
              </p>
            )}
            {notice?.ok && <ProximoPasso atual="ficha" versao={savedCount} />}
          </div>
        </form>
      )}
    </div>
  );
}
