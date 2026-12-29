'use client';

import { useState } from 'react';
import Modal from '@/components/ui/Modal';
import { useAccountData } from '@/hooks/use-account-data';
import { apiJson, jsonRequest } from '@/lib/api-client';
import { addDays, daysBetween, formatBRL, totalCents } from '@/lib/boost/rules';
import { BOOST_GENDERS, BOOST_MAX_AGE, BOOST_MAX_DAYS, BOOST_MIN_AGE, BOOST_MIN_DAYS, GENDER_LABEL, type BoostGender, type BoostOptions, type BoostView } from '@/lib/boost/types';
import { ERROR, FIELD_HINT, INPUT, LABEL } from '@/styles/conta';
import { BTN_PRIMARY_FULL, BTN_QUIET_FULL, BTN_QUIET_SM } from '@/styles/geral';
import type { BoostDialogProps, BoostFormProps, ExistingProps } from './types';

const dateBR = (day: string) => day.split('-').reverse().join('/');
/** "20" ou "20,50" em centavos; nulo se não for um valor. */
const toCents = (text: string): number | null => (/^\d{1,7}([.,]\d{1,2})?$/.test(text.trim()) ? Math.round(Number(text.trim().replace(',', '.')) * 100) : null);
const newKey = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Não foi possível concluir.');

const TITLES: Record<BoostView['estado'], string> = {
  criado: 'Campanha criada e pausada',
  criando: 'Criação em andamento',
  falhou: 'A criação falhou',
  incompleto: 'Criação incompleta: confira na Meta'
};

function Existing({ boost, onReleased }: ExistingProps) {
  const [error, setError] = useState('');
  async function release() {
    setError('');
    try {
      await apiJson(`/api/impulsionar/${boost.id}`, jsonRequest('DELETE'));
      onReleased?.();
    } catch (err) {
      setError(messageOf(err));
    }
  }
  return (
    <div className="grid gap-2.5 p-4 border border-line rounded-[14px] bg-surface-high">
      <p className="font-semibold">{TITLES[boost.estado]}</p>
      <p>
        {dateBR(boost.inicio)} a {dateBR(boost.fim)}, no máximo {formatBRL(boost.totalCentavos)} no total.
      </p>
      {boost.motivo && <p>{boost.motivo}</p>}
      {boost.estado === 'criado' && <p>Nada é gasto enquanto você não ativar. Revise e ative no Gerenciador de Anúncios.</p>}
      {boost.gerenciadorUrl && (
        <a className={BTN_PRIMARY_FULL} href={boost.gerenciadorUrl} target="_blank" rel="noreferrer">
          Abrir no Gerenciador de Anúncios
        </a>
      )}
      {onReleased && (
        <>
          <p className={FIELD_HINT}>Já apagou ou encerrou na Meta e quer criar outra deste post? Liberar não apaga nada na Meta.</p>
          <button type="button" className={BTN_QUIET_SM} onClick={release}>
            Liberar para criar outra
          </button>
        </>
      )}
      {error && (
        <p role="alert" className={ERROR}>
          {error}
        </p>
      )}
    </div>
  );
}

/** Formulário e, depois, o resumo que o dono confirma. Só o botão do resumo cria alguma coisa. */
function BoostForm({ mediaRowId, titulo, options, onClose, onCreated }: BoostFormProps) {
  const [daily, setDaily] = useState('');
  const [inicio, setInicio] = useState(options.amanha);
  const [fim, setFim] = useState(addDays(options.amanha, 4));
  const [idadeMin, setIdadeMin] = useState(BOOST_MIN_AGE);
  const [idadeMax, setIdadeMax] = useState(BOOST_MAX_AGE);
  const [genero, setGenero] = useState<BoostGender>('todos');
  const [linkCodigo, setLinkCodigo] = useState('');
  const [categoria, setCategoria] = useState(false);
  const [chave, setChave] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const cents = toCents(daily);
  const days = inicio && fim ? daysBetween(inicio, fim) : 0;
  const total = cents && days > 0 ? totalCents(cents, inicio, fim) : 0;
  const problem = !cents
    ? 'Informe o orçamento diário.'
    : cents > options.tetoDiarioCentavos
      ? `O teto diário do sistema é ${formatBRL(options.tetoDiarioCentavos)}.`
      : days < BOOST_MIN_DAYS || days > BOOST_MAX_DAYS
        ? `A campanha dura de ${BOOST_MIN_DAYS} a ${BOOST_MAX_DAYS} dias.`
        : !categoria
          ? 'Marque a declaração sobre o assunto do post.'
          : null;
  const link = options.links.find((l) => l.codigo === linkCodigo);

  async function create() {
    setBusy(true);
    setError('');
    try {
      const boost = await apiJson<BoostView>(
        '/api/impulsionar',
        jsonRequest('POST', {
          midia: mediaRowId,
          chave,
          diarioCentavos: cents,
          inicio,
          fim,
          idadeMin,
          idadeMax,
          genero,
          linkCodigo: linkCodigo || null,
          categoriaConfirmada: categoria,
          confirmo: true,
          totalConfirmadoCentavos: total
        })
      );
      onCreated(boost);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  if (chave) {
    const rows: [string, string][] = [
      ['Post', titulo],
      ['Público', `Brasil, ${idadeMin} a ${idadeMax} anos, ${GENDER_LABEL[genero].toLowerCase()}, só no Instagram`],
      ['Destino', link ? `Link rastreado "${link.titulo}"` : 'O próprio post (engajamento)'],
      ['Orçamento diário', `${formatBRL(cents ?? 0)} em média`],
      ['Datas', `${dateBR(inicio)} a ${dateBR(fim)} (${days} dias, horário de Brasília)`],
      ['Total máximo', formatBRL(total)],
      ['Conta e Página', `${options.conta}, Página ${options.pagina}`]
    ];
    return (
      <Modal
        title="Confirme antes de criar"
        description="A campanha é criada PAUSADA. Nada é gasto até você ativar no Gerenciador de Anúncios."
        onClose={onClose}
        footer={
          <>
            <button type="button" className={BTN_QUIET_FULL} onClick={() => setChave(null)} disabled={busy}>
              Voltar
            </button>
            <button type="button" className={BTN_PRIMARY_FULL} onClick={create} disabled={busy}>
              {busy ? 'Criando…' : 'Criar campanha pausada'}
            </button>
          </>
        }
      >
        <dl className="grid gap-3">
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt className="text-[0.8125rem] text-muted">{label}</dt>
              <dd className="font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        <p className={FIELD_HINT}>
          O total é o limite do período. A Meta distribui o valor entre os dias e pode gastar mais que a média em alguns deles. Se você ativar depois da data de início, o mesmo total é distribuído nos dias que sobrarem.
        </p>
        {error && (
          <p role="alert" className={ERROR}>
            {error}
          </p>
        )}
      </Modal>
    );
  }

  return (
    <Modal
      title="Impulsionar este post"
      description={titulo}
      onClose={onClose}
      footer={
        <>
          <button type="button" className={BTN_QUIET_FULL} onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className={BTN_PRIMARY_FULL} onClick={() => setChave(newKey())} disabled={problem !== null}>
            Revisar
          </button>
        </>
      }
    >
      <div>
        <label htmlFor="boost-daily" className={LABEL}>
          Orçamento diário (R$)
        </label>
        <p className={FIELD_HINT}>Teto do sistema: {formatBRL(options.tetoDiarioCentavos)} por dia.</p>
        <input id="boost-daily" className={INPUT} inputMode="decimal" value={daily} onChange={(e) => setDaily(e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className={LABEL}>
          Início
          <input type="date" className={INPUT} min={options.amanha} value={inicio} onChange={(e) => setInicio(e.target.value)} />
        </label>
        <label className={LABEL}>
          Término
          <input type="date" className={INPUT} min={addDays(inicio || options.amanha, BOOST_MIN_DAYS - 1)} max={addDays(inicio || options.amanha, BOOST_MAX_DAYS - 1)} value={fim} onChange={(e) => setFim(e.target.value)} />
        </label>
        <label className={LABEL}>
          Idade mínima
          <input type="number" className={INPUT} min={BOOST_MIN_AGE} max={idadeMax} value={idadeMin} onChange={(e) => setIdadeMin(Number(e.target.value))} />
        </label>
        <label className={LABEL}>
          Idade máxima
          <input type="number" className={INPUT} min={idadeMin} max={BOOST_MAX_AGE} value={idadeMax} onChange={(e) => setIdadeMax(Number(e.target.value))} />
        </label>
      </div>
      <label className={LABEL}>
        Gênero
        <select className={INPUT} value={genero} onChange={(e) => setGenero(e.target.value as BoostGender)}>
          {BOOST_GENDERS.map((g) => (
            <option key={g} value={g}>
              {GENDER_LABEL[g]}
            </option>
          ))}
        </select>
      </label>
      {options.links.length > 0 && (
        <label className={LABEL}>
          Destino do anúncio (opcional)
          <select className={INPUT} value={linkCodigo} onChange={(e) => setLinkCodigo(e.target.value)}>
            <option value="">O próprio post (engajamento)</option>
            {options.links.map((l) => (
              <option key={l.codigo} value={l.codigo}>
                Link rastreado: {l.titulo}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="flex gap-2.5 items-start">
        <input type="checkbox" className="mt-1" checked={categoria} onChange={(e) => setCategoria(e.target.checked)} />
        <span>O post não trata de crédito ou produtos financeiros, emprego, moradia, política, eleições, temas sociais nem jogos de azar.</span>
      </label>
      {problem && <p className={FIELD_HINT}>{problem}</p>}
    </Modal>
  );
}

/** Janela do "Impulsionar": lê o que é possível e, se der, mostra o formulário. */
export default function BoostDialog({ mediaRowId, titulo, onClose }: BoostDialogProps) {
  const [created, setCreated] = useState<BoostView | null>(null);
  const { state, reload } = useAccountData<BoostOptions>(`/api/impulsionar?midia=${encodeURIComponent(mediaRowId)}`);
  const options = state.status === 'ok' ? state.data : null;

  if (!created && options?.estado === 'ok' && !options.registro) {
    return <BoostForm mediaRowId={mediaRowId} titulo={titulo} options={options} onClose={onClose} onCreated={setCreated} />;
  }

  return (
    <Modal
      title="Impulsionar este post"
      description={titulo}
      onClose={onClose}
      footer={
        <button type="button" className={BTN_QUIET_FULL} onClick={onClose}>
          Fechar
        </button>
      }
    >
      {created && <Existing boost={created} />}
      {!created && state.status === 'loading' && <p>Conferindo a conta de anúncios…</p>}
      {!created && state.status === 'error' && (
        <p role="alert" className={ERROR}>
          {state.message}
        </p>
      )}
      {!created && options?.registro && <Existing boost={options.registro} onReleased={reload} />}
      {!created && options?.estado === 'indisponivel' && <p>{options.mensagem}</p>}
    </Modal>
  );
}
