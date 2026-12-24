import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api-error';
import { LEAD_LIMITS, LEAD_STAGES, type LeadView } from '@/lib/leads/lead-types';
import { groupByStage, isValidDate, nextActionState, parseLeadEdit, parseLeadInput, reconcileLinks, sortForBoard, summarizeLeads, todayKey } from './lead';

const fails = (fn: () => unknown, pattern: RegExp) => {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(ApiError);
    expect((e as ApiError).status).toBe(400);
    expect((e as ApiError).message).toMatch(pattern);
    return;
  }
  throw new Error('devia ter falhado');
};

const lead = (over: Partial<LeadView> = {}): LeadView => ({
  id: 'l1', nome: 'Maria', contato: null, origem: 'manual', funnelId: null, pieceId: null, estagio: 'novo', valorCentavos: null,
  notas: null, proximaAcao: null, proximaData: null, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', ...over
});

describe('parseLeadInput', () => {
  it('só o nome é obrigatório e a origem padrão é manual', () => {
    expect(parseLeadInput({ nome: '  Maria   Silva ' })).toEqual({ nome: 'Maria Silva', origem: 'manual' });
    fails(() => parseLeadInput({}), /nome/);
    fails(() => parseLeadInput({ nome: '   ' }), /nome/);
    fails(() => parseLeadInput({ nome: 3 }), /texto/);
    fails(() => parseLeadInput(null), /objeto/);
    fails(() => parseLeadInput([]), /objeto/);
  });

  it('lê todos os campos e trata vazio como ausente', () => {
    const input = parseLeadInput({ nome: 'João', contato: ' joao@x.com ', origem: 'indicacao', valorCentavos: 150000, notas: 'Quer\r\nproposta\u0000 hoje', proximaAcao: 'Ligar', proximaData: '2026-12-20', extra: 'ignorado' });
    expect(input).toEqual({ nome: 'João', contato: 'joao@x.com', origem: 'indicacao', valorCentavos: 150000, notas: 'Quer\nproposta hoje', proximaAcao: 'Ligar', proximaData: '2026-12-20' });
    expect(parseLeadInput({ nome: 'A', contato: '', notas: ' ', proximaData: '', valorCentavos: null })).toEqual({ nome: 'A', origem: 'manual' });
  });

  it('limpa caracteres de controle e recusa texto grande demais em vez de cortar', () => {
    expect(parseLeadInput({ nome: 'A\u0007B\nC' }).nome).toBe('A B C');
    fails(() => parseLeadInput({ nome: 'x'.repeat(LEAD_LIMITS.nome + 1) }), /passou de 120/);
    fails(() => parseLeadInput({ nome: 'A', contato: 'x'.repeat(LEAD_LIMITS.contato + 1) }), /contato/);
    fails(() => parseLeadInput({ nome: 'A', notas: 'x'.repeat(LEAD_LIMITS.notas + 1) }), /notas/);
    fails(() => parseLeadInput({ nome: 'A', proximaAcao: 'x'.repeat(LEAD_LIMITS.proximaAcao + 1) }), /próxima ação/);
    expect(parseLeadInput({ nome: 'x'.repeat(LEAD_LIMITS.nome) }).nome).toHaveLength(LEAD_LIMITS.nome);
  });

  it('valida o valor: inteiro em centavos de 0 até o máximo', () => {
    expect(parseLeadInput({ nome: 'A', valorCentavos: 0 }).valorCentavos).toBe(0);
    expect(parseLeadInput({ nome: 'A', valorCentavos: LEAD_LIMITS.valorMaxCentavos }).valorCentavos).toBe(LEAD_LIMITS.valorMaxCentavos);
    fails(() => parseLeadInput({ nome: 'A', valorCentavos: -1 }), /negativo/);
    fails(() => parseLeadInput({ nome: 'A', valorCentavos: 10.5 }), /inteiro/);
    fails(() => parseLeadInput({ nome: 'A', valorCentavos: '100' }), /inteiro/);
    fails(() => parseLeadInput({ nome: 'A', valorCentavos: LEAD_LIMITS.valorMaxCentavos + 1 }), /máximo/);
    fails(() => parseLeadInput({ nome: 'A', valorCentavos: Number.NaN }), /inteiro/);
  });

  it('valida a data como dia real YYYY-MM-DD', () => {
    expect(parseLeadInput({ nome: 'A', proximaData: '2028-02-29' }).proximaData).toBe('2028-02-29');
    for (const bad of ['2026-02-30', '2026-13-01', '17/12/2026', '2026-1-1', 'amanhã']) fails(() => parseLeadInput({ nome: 'A', proximaData: bad }), /data/);
    fails(() => parseLeadInput({ nome: 'A', proximaData: 20261217 }), /data/);
    expect(isValidDate('2026-12-31')).toBe(true);
    expect(isValidDate('2026-04-31')).toBe(false);
  });

  it('recusa origem fora da lista', () => {
    fails(() => parseLeadInput({ nome: 'A', origem: 'facebook' }), /origem/);
  });

  it('funnelId e pieceId só valem com origem funil ou post, e a peça vem com o funil', () => {
    expect(parseLeadInput({ nome: 'A', origem: 'funil', funnelId: 'f1', pieceId: 'p1' })).toMatchObject({ funnelId: 'f1', pieceId: 'p1' });
    expect(parseLeadInput({ nome: 'A', origem: 'post', funnelId: 'f1' })).toMatchObject({ funnelId: 'f1' });
    expect(parseLeadInput({ nome: 'A', origem: 'funil' })).not.toHaveProperty('funnelId');
    fails(() => parseLeadInput({ nome: 'A', origem: 'manual', funnelId: 'f1' }), /funil ou de um post/);
    fails(() => parseLeadInput({ nome: 'A', funnelId: 'f1' }), /funil ou de um post/);
    fails(() => parseLeadInput({ nome: 'A', origem: 'indicacao', pieceId: 'p1' }), /funil ou de um post/);
    fails(() => parseLeadInput({ nome: 'A', origem: 'funil', pieceId: 'p1' }), /funil da peça/);
    fails(() => parseLeadInput({ nome: 'A', origem: 'funil', funnelId: 'f 1;--' }), /inválido/);
    fails(() => parseLeadInput({ nome: 'A', origem: 'funil', funnelId: 7 }), /inválido/);
  });
});

describe('parseLeadEdit', () => {
  it('só o que veio muda e vazio ou nulo limpa um campo opcional', () => {
    expect(parseLeadEdit({ estagio: 'conversando' })).toEqual({ estagio: 'conversando' });
    expect(parseLeadEdit({ contato: null, notas: '  ', proximaAcao: '', proximaData: null, valorCentavos: null, funnelId: null, pieceId: '' })).toEqual({
      contato: null, notas: null, proximaAcao: null, proximaData: null, valorCentavos: null, funnelId: null, pieceId: null
    });
    expect(parseLeadEdit({ nome: ' Novo  nome ', valorCentavos: 0, proximaData: '2026-12-25' })).toEqual({ nome: 'Novo nome', valorCentavos: 0, proximaData: '2026-12-25' });
  });

  it('recusa edição sem campo, nome vazio, estágio e origem inválidos', () => {
    fails(() => parseLeadEdit({}), /nada para alterar/);
    fails(() => parseLeadEdit({ desconhecido: 1 }), /nada para alterar/);
    fails(() => parseLeadEdit({ nome: '' }), /nome/);
    fails(() => parseLeadEdit({ nome: null }), /nome/);
    fails(() => parseLeadEdit({ estagio: 'qualquer' }), /estágio/);
    fails(() => parseLeadEdit({ estagio: null }), /estágio/);
    fails(() => parseLeadEdit({ origem: 'zzz' }), /origem/);
    fails(() => parseLeadEdit({ valorCentavos: -5 }), /negativo/);
    fails(() => parseLeadEdit({ proximaData: '2026-02-31' }), /data/);
    fails(() => parseLeadEdit({ notas: 'x'.repeat(LEAD_LIMITS.notas + 1) }), /notas/);
    fails(() => parseLeadEdit('texto'), /objeto/);
  });

  it('mudar a origem para uma sem vínculo não aceita funil junto', () => {
    expect(parseLeadEdit({ origem: 'manual' })).toEqual({ origem: 'manual' });
    expect(parseLeadEdit({ origem: 'manual', funnelId: null, pieceId: null })).toEqual({ origem: 'manual', funnelId: null, pieceId: null });
    fails(() => parseLeadEdit({ origem: 'outro', funnelId: 'f1' }), /funil ou de um post/);
    fails(() => parseLeadEdit({ funnelId: null, pieceId: 'p1' }), /funil da peça/);
  });
});

describe('reconcileLinks', () => {
  const linked = { origem: 'funil' as const, funnelId: 'f1', pieceId: 'p1' };
  it('trocar a origem para uma sem vínculo limpa o funil e a peça', () => {
    expect(reconcileLinks(linked, { origem: 'manual' })).toEqual({ origem: 'manual', funnelId: null, pieceId: null });
  });
  it('não mexe no vínculo quando a edição não toca nele', () => {
    expect(reconcileLinks(linked, { notas: 'x' })).toEqual({ notas: 'x' });
    expect(reconcileLinks({ origem: 'manual', funnelId: null, pieceId: null }, { notas: 'x' })).toEqual({ notas: 'x' });
  });
  it('trocar de funil limpa a peça antiga; mandar a peça nova junto a mantém', () => {
    expect(reconcileLinks(linked, { funnelId: 'f2' })).toEqual({ funnelId: 'f2', pieceId: null });
    expect(reconcileLinks(linked, { funnelId: 'f2', pieceId: 'p9' })).toEqual({ funnelId: 'f2', pieceId: 'p9' });
  });
  it('recusa funil em lead de origem sem vínculo e peça sem funil', () => {
    fails(() => reconcileLinks({ origem: 'manual', funnelId: null, pieceId: null }, { funnelId: 'f1' }), /funil ou de um post/);
    fails(() => reconcileLinks({ origem: 'funil', funnelId: null, pieceId: null }, { pieceId: 'p1' }), /funil da peça/);
    expect(reconcileLinks(linked, { funnelId: null })).toEqual({ funnelId: null, pieceId: null });
    fails(() => reconcileLinks(linked, { funnelId: null, pieceId: 'p2' }), /funil da peça/);
    expect(reconcileLinks(linked, { funnelId: null, pieceId: null })).toEqual({ funnelId: null, pieceId: null });
  });
});

describe('summarizeLeads', () => {
  it('sem leads: tudo zero nas contagens e nulo onde não há dado', () => {
    const s = summarizeLeads([]);
    expect(s.total).toBe(0);
    expect(Object.keys(s.porEstagio)).toEqual([...LEAD_STAGES]);
    expect(s.taxaDeFechamento).toBeNull();
    expect(s.emNegociacaoCentavos).toBeNull();
    expect(s.fechadoCentavos).toBeNull();
  });

  it('taxa de fechamento fica nula enquanto ninguém foi decidido', () => {
    expect(summarizeLeads([lead(), lead({ estagio: 'conversando' }), lead({ estagio: 'proposta' })]).taxaDeFechamento).toBeNull();
  });

  it('taxa = fechou ÷ (fechou + não fechou), em % inteiro; zero fechado com perdidos é 0%', () => {
    expect(summarizeLeads([lead({ estagio: 'ganho' }), lead({ estagio: 'perdido' }), lead({ estagio: 'perdido' }), lead()]).taxaDeFechamento).toBe(33);
    expect(summarizeLeads([lead({ estagio: 'perdido' })]).taxaDeFechamento).toBe(0);
    expect(summarizeLeads([lead({ estagio: 'ganho' })]).taxaDeFechamento).toBe(100);
  });

  it('soma o que está em negociação e o fechado, e fica nulo sem valores', () => {
    const s = summarizeLeads([
      lead({ valorCentavos: 1000 }),
      lead({ estagio: 'conversando', valorCentavos: 2500 }),
      lead({ estagio: 'proposta' }),
      lead({ estagio: 'ganho', valorCentavos: 7000 }),
      lead({ estagio: 'perdido', valorCentavos: 9999 })
    ]);
    expect(s.emNegociacaoCentavos).toBe(3500);
    expect(s.fechadoCentavos).toBe(7000);
    expect(s.porEstagio).toEqual({ novo: 1, conversando: 1, proposta: 1, ganho: 1, perdido: 1 });
    const none = summarizeLeads([lead(), lead({ estagio: 'ganho' })]);
    expect(none.emNegociacaoCentavos).toBeNull();
    expect(none.fechadoCentavos).toBeNull();
    expect(summarizeLeads([lead({ valorCentavos: 0 })]).emNegociacaoCentavos).toBe(0);
  });
});

describe('nextActionState', () => {
  const hoje = '2026-12-17';
  it('vencida, hoje e próxima', () => {
    expect(nextActionState(lead({ proximaData: '2026-12-16' }), hoje)).toBe('vencida');
    expect(nextActionState(lead({ proximaData: '2026-12-17' }), hoje)).toBe('hoje');
    expect(nextActionState(lead({ proximaData: '2026-12-18' }), hoje)).toBe('proxima');
    expect(nextActionState(lead({ proximaData: '2027-01-01' }), hoje)).toBe('proxima');
  });
  it('sem data, ou com o lead já decidido, não há o que cobrar', () => {
    expect(nextActionState(lead(), hoje)).toBeNull();
    expect(nextActionState(lead({ estagio: 'ganho', proximaData: '2026-12-01' }), hoje)).toBeNull();
    expect(nextActionState(lead({ estagio: 'perdido', proximaData: '2026-12-01' }), hoje)).toBeNull();
  });
  it('todayKey usa o dia do relógio local', () => {
    expect(todayKey(new Date(2026, 11, 5, 23, 59))).toBe('2026-12-05');
  });
});

describe('ordem do quadro', () => {
  const hoje = '2026-12-17';
  it('vencida, hoje, próximas por data e depois quem não tem ação, do mais recente ao mais antigo', () => {
    const list = [
      lead({ id: 'a', proximaData: null, updatedAt: '2026-12-10T00:00:00Z' }),
      lead({ id: 'b', proximaData: '2026-12-20' }),
      lead({ id: 'c', proximaData: '2026-12-10' }),
      lead({ id: 'd', proximaData: '2026-12-17' }),
      lead({ id: 'e', proximaData: null, updatedAt: '2026-12-15T00:00:00Z' }),
      lead({ id: 'f', proximaData: '2026-12-18' }),
      lead({ id: 'g', proximaData: '2026-12-01' })
    ];
    expect(sortForBoard(list, hoje).map((l) => l.id)).toEqual(['g', 'c', 'd', 'f', 'b', 'e', 'a']);
    expect(list.map((l) => l.id)[0]).toBe('a');
  });
  it('lead decidido com data antiga não passa na frente', () => {
    const list = [lead({ id: 'x', estagio: 'ganho', proximaData: '2026-01-01' }), lead({ id: 'y', estagio: 'ganho', proximaData: '2026-12-18' })];
    expect(sortForBoard(list, hoje).map((l) => l.id)).toEqual(['y', 'x']);
  });
  it('agrupa por estágio, com todas as colunas', () => {
    const g = groupByStage([lead({ id: 'a' }), lead({ id: 'b', estagio: 'ganho' })], hoje);
    expect(Object.keys(g)).toEqual([...LEAD_STAGES]);
    expect(g.novo.map((l) => l.id)).toEqual(['a']);
    expect(g.ganho.map((l) => l.id)).toEqual(['b']);
    expect(g.perdido).toEqual([]);
  });
});
