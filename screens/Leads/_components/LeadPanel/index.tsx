'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { cn } from '@/lib/utils';
import { BTN_PRIMARY, BTN_QUIET, BTN_QUIET_SM, PN_EYEBROW } from '@/styles/painel';
import { PIECE_KIND_LABEL, FUNNEL_STAGE_LABEL, type FunnelView } from '@/lib/agents/funnel-types';
import { isLinkedOrigin } from '@/lib/leads/lead';
import { LEAD_LIMITS, LEAD_ORIGINS, LEAD_ORIGIN_LABEL, LEAD_STAGES, LEAD_STAGE_LABEL, isLeadOrigin, isLeadStage, type LeadEdit, type LeadInput, type LeadOrigin, type LeadStage, type LeadView } from '@/lib/leads/lead-types';
import { moneyToInput, parseMoneyInput } from '@/lib/leads/lead-view';
import CrmSend from '../CrmSend';
import FollowUp from '../FollowUp';
import type { LeadPanelProps } from './types';
import { getFunnel } from '../../leads-client';

interface FormState {
  nome: string;
  contato: string;
  origem: LeadOrigin;
  funnelId: string;
  pieceId: string;
  estagio: LeadStage;
  valor: string;
  proximaAcao: string;
  proximaData: string;
  notas: string;
  linkCodigo: string;
}

type Errors = Partial<Record<'nome' | 'valor', string>>;

const initial = (lead?: LeadView): FormState => ({
  nome: lead?.nome ?? '',
  contato: lead?.contato ?? '',
  origem: lead?.origem ?? 'manual',
  funnelId: lead?.funnelId ?? '',
  pieceId: lead?.pieceId ?? '',
  estagio: lead?.estagio ?? 'novo',
  valor: moneyToInput(lead?.valorCentavos ?? null),
  proximaAcao: lead?.proximaAcao ?? '',
  proximaData: lead?.proximaData ?? '',
  notas: lead?.notas ?? '',
  linkCodigo: ''
});

type PiecesState = { funnelId: string; status: 'ok'; pecas: FunnelView['pecas'] } | { funnelId: string; status: 'error'; message: string };

/**
 * O painel lateral do lead: cadastro novo ou edição, com todos os campos. É um `<dialog>` modal: o foco fica preso nele,
 * Esc fecha e o foco volta para o botão que o abriu.
 */
export default function LeadPanel({
  lead,
  funnels,
  onReloadFunnels,
  onClose,
  onCreate,
  onEdit,
  onRemove,
  onSaved
}: LeadPanelProps) {
  const uid = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<FormState>(() => initial(lead));
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [pieces, setPieces] = useState<PiecesState | null>(null);
  const errorBox = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal();
    nameInput.current?.focus();
  }, []);

  const linked = isLinkedOrigin(form.origem);
  const piecesLoading = linked && form.funnelId !== '' && pieces?.funnelId !== form.funnelId;

  // As peças do funil escolhido
  useEffect(() => {
    if (!linked || !form.funnelId) return;
    let cancelled = false;
    const id = form.funnelId;
    getFunnel(id)
      .then((f) => !cancelled && setPieces({ funnelId: id, status: 'ok', pecas: f.pecas }))
      .catch((e: unknown) => !cancelled && setPieces({ funnelId: id, status: 'error', message: e instanceof Error ? e.message : 'Não foi possível ler as peças do funil.' }));
    return () => {
      cancelled = true;
    };
  }, [linked, form.funnelId]);

  useEffect(() => {
    if (serverError) errorBox.current?.focus();
  }, [serverError]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (key === 'nome' || key === 'valor') setErrors((e) => ({ ...e, [key]: undefined }));
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    const nome = form.nome.trim();
    const money = parseMoneyInput(form.valor);
    const next: Errors = {};
    if (!nome) next.nome = 'Escreva o nome do lead.';
    if (!money.ok) next.valor = money.message;
    if (next.nome || next.valor || !money.ok) {
      setErrors(next);
      document.getElementById(`${uid}-${next.nome ? 'nome' : 'valor'}`)?.focus();
      return;
    }
    setErrors({});
    setServerError(null);
    setSaving(true);
    const origemLinked = isLinkedOrigin(form.origem);
    const funnelId = origemLinked ? form.funnelId : '';
    const pieceId = origemLinked && funnelId ? form.pieceId : '';
    let error: string | null;
    if (lead) {
      const edit: LeadEdit = {
        nome,
        contato: form.contato.trim() || null,
        origem: form.origem,
        estagio: form.estagio,
        valorCentavos: money.centavos,
        notas: form.notas.trim() || null,
        proximaAcao: form.proximaAcao.trim() || null,
        proximaData: form.proximaData || null
      };
      // O vínculo só segue no pedido quando mudou: o servidor confere o funil, e uma edição qualquer não deve depender disso
      if (funnelId !== (lead.funnelId ?? '')) edit.funnelId = funnelId || null;
      if (pieceId !== (lead.pieceId ?? '')) edit.pieceId = pieceId || null;
      error = await onEdit(lead.id, edit);
    } else {
      const input: LeadInput = { nome, origem: form.origem };
      if (form.contato.trim()) input.contato = form.contato.trim();
      if (funnelId) input.funnelId = funnelId;
      if (pieceId) input.pieceId = pieceId;
      if (money.centavos !== null) input.valorCentavos = money.centavos;
      if (form.notas.trim()) input.notas = form.notas.trim();
      if (form.proximaAcao.trim()) input.proximaAcao = form.proximaAcao.trim();
      if (form.proximaData) input.proximaData = form.proximaData;
      if (form.linkCodigo.trim()) input.linkCodigo = form.linkCodigo.trim();
      error = await onCreate(input);
    }
    setSaving(false);
    if (error) setServerError(error);
    else onClose();
  }

  async function remove() {
    if (!lead || saving) return;
    setSaving(true);
    setServerError(null);
    const error = await onRemove(lead.id);
    setSaving(false);
    if (error) {
      setConfirming(false);
      setServerError(error);
    } else onClose();
  }

  const id = (name: string) => `${uid}-${name}`;
  const invalid = (field: keyof Errors) => (errors[field] ? { 'aria-invalid': true, 'aria-describedby': id(`${field}-erro`) } : {});
  const funis = funnels.status === 'ok' ? funnels.funis : [];
  const piecesOk = pieces?.funnelId === form.funnelId && pieces.status === 'ok' ? pieces.pecas : [];
  const piecesError = pieces?.funnelId === form.funnelId && pieces.status === 'error' ? pieces.message : null;
  // O funil gravado pode não estar na lista (arquivado ou lista fora do ar): continua escolhível
  const knownFunnel = funis.some((f) => f.id === form.funnelId);

  return (
    <dialog
      ref={dialog}
      className="ld-panel"
      aria-labelledby={id('titulo')}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialog.current) dialog.current?.close();
      }}
    >
      <form className="ld-form" onSubmit={(e) => void submit(e)} noValidate aria-busy={saving}>
        <header className="ld-panel-head">
          <div>
            <span className={PN_EYEBROW}>{lead ? 'Editar lead' : 'Novo lead'}</span>
            <h2 id={id('titulo')}>{lead ? lead.nome : 'Quem entrou em contato?'}</h2>
          </div>
          <button type="button" className={BTN_QUIET_SM} onClick={() => dialog.current?.close()}>
            Fechar
          </button>
        </header>

        {serverError && (
          <p className="ld-banner" data-tone="erro" role="alert" tabIndex={-1} ref={errorBox}>
            {serverError}
          </p>
        )}

        <div className="ld-field">
          <label htmlFor={id('nome')}>Nome</label>
          <input id={id('nome')} ref={nameInput} type="text" maxLength={LEAD_LIMITS.nome} value={form.nome} onChange={(e) => set('nome', e.target.value)} autoComplete="off" required {...invalid('nome')} />
          {errors.nome && (
            <p id={id('nome-erro')} className="ld-field-error" role="alert">
              {errors.nome}
            </p>
          )}
        </div>

        <div className="ld-field">
          <label htmlFor={id('contato')}>Contato (telefone, e-mail ou @)</label>
          <input id={id('contato')} type="text" maxLength={LEAD_LIMITS.contato} value={form.contato} onChange={(e) => set('contato', e.target.value)} autoComplete="off" />
        </div>

        <div className="ld-row">
          <div className="ld-field">
            <label htmlFor={id('origem')}>De onde veio</label>
            <select id={id('origem')} value={form.origem} onChange={(e) => isLeadOrigin(e.target.value) && set('origem', e.target.value)}>
              {LEAD_ORIGINS.map((o) => (
                <option key={o} value={o}>
                  {LEAD_ORIGIN_LABEL[o]}
                </option>
              ))}
            </select>
          </div>
          {lead && (
            <div className="ld-field">
              <label htmlFor={id('estagio')}>Estágio</label>
              <select id={id('estagio')} value={form.estagio} onChange={(e) => isLeadStage(e.target.value) && set('estagio', e.target.value)}>
                {LEAD_STAGES.map((s) => (
                  <option key={s} value={s}>
                    {LEAD_STAGE_LABEL[s]}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {!lead && (
          <div className="ld-field">
            <label htmlFor={id('codigo')}>Código do link (opcional)</label>
            <input id={id('codigo')} type="text" maxLength={16} value={form.linkCodigo} onChange={(e) => set('linkCodigo', e.target.value)} autoComplete="off" />
            <p className="ld-hint">Vem na mensagem do WhatsApp. Com ele, a origem é a do link e o contato conta no post certo.</p>
          </div>
        )}
        {lead?.aceiteEm && <p className="ld-hint">Chegou pelo formulário de um link e aceitou o contato em {new Date(lead.aceiteEm).toLocaleString('pt-BR')}.</p>}

        {linked && (
          <fieldset className="ld-field ld-link">
            <legend>{form.origem === 'funil' ? 'Qual funil e qual peça trouxeram o contato' : 'Funil e peça do post'}</legend>
            <label htmlFor={id('funil')}>Funil</label>
            <select
              id={id('funil')}
              value={form.funnelId}
              disabled={funnels.status === 'loading'}
              onChange={(e) => setForm((f) => ({ ...f, funnelId: e.target.value, pieceId: '' }))}
            >
              <option value="">{funnels.status === 'loading' ? 'Carregando os funis…' : 'Nenhum funil escolhido'}</option>
              {form.funnelId && !knownFunnel && <option value={form.funnelId}>Funil já ligado a este lead</option>}
              {funis.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.titulo}
                </option>
              ))}
            </select>
            {funnels.status === 'error' && (
              <p className="ld-hint" role="alert">
                {funnels.message}{' '}
                <button type="button" className="ld-link-btn" onClick={onReloadFunnels}>
                  Tentar de novo
                </button>
              </p>
            )}
            {funnels.status === 'ok' && funis.length === 0 && <p className="ld-hint">Você ainda não tem funis. Crie um em Campanhas, no Funil de peças, para ligar o lead a ele.</p>}

            {form.funnelId && (
              <>
                <label htmlFor={id('peca')}>Peça</label>
                <select id={id('peca')} value={form.pieceId} disabled={piecesLoading || piecesError !== null} onChange={(e) => set('pieceId', e.target.value)}>
                  <option value="">{piecesLoading ? 'Carregando as peças…' : 'Nenhuma peça escolhida'}</option>
                  {form.pieceId && !piecesOk.some((p) => p.id === form.pieceId) && !piecesLoading && <option value={form.pieceId}>Peça já ligada a este lead</option>}
                  {piecesOk.map((p) => (
                    <option key={p.id} value={p.id}>
                      {`${FUNNEL_STAGE_LABEL[p.etapa]} · dia ${p.dia} · ${PIECE_KIND_LABEL[p.tipo]}: ${p.titulo}`}
                    </option>
                  ))}
                </select>
                {piecesError && (
                  <p className="ld-hint" role="alert">
                    {piecesError} Você pode salvar o lead sem escolher a peça.
                  </p>
                )}
              </>
            )}
          </fieldset>
        )}

        <div className="ld-row">
          <div className="ld-field">
            <label htmlFor={id('valor')}>Valor (R$)</label>
            <input id={id('valor')} type="text" inputMode="decimal" value={form.valor} onChange={(e) => set('valor', e.target.value)} placeholder="Ex.: 1.500,00" autoComplete="off" {...invalid('valor')} />
            {errors.valor ? (
              <p id={id('valor-erro')} className="ld-field-error" role="alert">
                {errors.valor}
              </p>
            ) : (
              <p className="ld-hint">Deixe vazio se ainda não sabe.</p>
            )}
          </div>
        </div>

        <div className="ld-row">
          <div className="ld-field">
            <label htmlFor={id('acao')}>Próxima ação</label>
            <input id={id('acao')} type="text" maxLength={LEAD_LIMITS.proximaAcao} value={form.proximaAcao} onChange={(e) => set('proximaAcao', e.target.value)} placeholder="Ex.: ligar para confirmar" autoComplete="off" />
          </div>
          <div className="ld-field">
            <label htmlFor={id('data')}>Para quando</label>
            <input id={id('data')} type="date" value={form.proximaData} onChange={(e) => set('proximaData', e.target.value)} />
          </div>
        </div>

        <div className="ld-field">
          <label htmlFor={id('notas')}>Notas</label>
          <textarea id={id('notas')} rows={5} maxLength={LEAD_LIMITS.notas} value={form.notas} onChange={(e) => set('notas', e.target.value)} />
        </div>

        {lead && (
          <>
            <FollowUp
              lead={lead}
              disabled={saving}
              onDone={(saved) => {
                // O formulário acompanha, para "Salvar" não devolver a ação que acabou de ser cumprida
                setForm((f) => ({ ...f, proximaAcao: saved.proximaAcao ?? '', proximaData: saved.proximaData ?? '' }));
                onSaved(saved);
              }}
            />
            <CrmSend lead={lead} disabled={saving} onSent={onSaved} />
          </>
        )}

        <footer className="ld-panel-foot">
          {lead && !confirming && (
            <button type="button" className={cn(BTN_QUIET_SM, 'ld-danger')} disabled={saving} onClick={() => setConfirming(true)}>
              Excluir lead
            </button>
          )}
          {lead && confirming && (
            <span className="ld-confirm" role="group" aria-label="Confirmar a exclusão">
              <span>Excluir {lead.nome} de vez?</span>
              <button type="button" className={cn(BTN_QUIET_SM, 'border-danger text-danger!')} disabled={saving} onClick={() => void remove()}>
                Sim, excluir
              </button>
              <button type="button" className={BTN_QUIET_SM} disabled={saving} onClick={() => setConfirming(false)}>
                Manter
              </button>
            </span>
          )}
          <span className="ld-foot-end">
            <button type="button" className={BTN_QUIET} disabled={saving} onClick={() => dialog.current?.close()}>
              Cancelar
            </button>
            <button type="submit" className={BTN_PRIMARY} disabled={saving}>
              {saving ? 'Salvando…' : lead ? 'Salvar' : 'Cadastrar lead'}
            </button>
          </span>
        </footer>
      </form>
    </dialog>
  );
}
