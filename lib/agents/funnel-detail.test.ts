import { describe, expect, it } from 'vitest';
import { countByKind, howToMeasure, pieceSituation, situationLabel, stageCalendar, stageCtas, stageDetail } from './funnel-detail';
import { SAMPLE_FUNNEL } from './funnel-sample';
import type { FunnelPieceView, FunnelView } from './funnel-types';
import { NO_DATA } from './funnel-view';

const piece = (over: Partial<FunnelPieceView>): FunnelPieceView => ({
  id: 'p',
  ordem: 0,
  etapa: 'atracao',
  tipo: 'feed',
  titulo: 'Título',
  tema: 'Tema',
  cta: 'Siga',
  dia: 1,
  texto: null,
  requestId: null,
  postDate: null,
  postSlot: null,
  ...over
});

describe('stageDetail', () => {
  it('monta o detalhamento com o que o funil tem', () => {
    const d = stageDetail(SAMPLE_FUNNEL, 'interesse');
    expect(d).toMatchObject({ posicao: 2, label: 'Interesse', faixa: 'Dias 11 a 20', duracao: 10, publico: 'Donos de pequenas empresas e contadores', metrica: 'Salvamentos e compartilhamentos' });
    expect(d.ctas).toEqual([{ texto: 'Salve para consultar depois', pecas: 1 }]);
    expect(d.tipos).toEqual([{ tipo: 'carrossel', label: 'Carrossel', total: 1 }]);
    expect(d.semanas.map((w) => [w.numero, w.dias.map((x) => x.dia), w.totalPecas])).toEqual([
      [2, [11, 12, 13, 14], 1],
      [3, [15, 16, 17, 18, 19, 20], 0]
    ]);
    expect(d.situacao).toMatchObject({ total: 1, enviadas: 0, comTexto: 0, pendentes: 1 });
  });

  it('usa "Sem dado" e listas vazias quando falta tudo', () => {
    const vazio = { ...SAMPLE_FUNNEL, briefing: { ...SAMPLE_FUNNEL.briefing, publico: undefined }, etapas: [], pecas: [] } as FunnelView;
    const d = stageDetail(vazio, 'decisao');
    expect(d).toMatchObject({ objetivo: NO_DATA, publico: NO_DATA, mensagem: NO_DATA, metrica: NO_DATA, comoMedir: NO_DATA, faixa: NO_DATA, duracao: null });
    expect([d.ctas, d.tipos, d.semanas, d.semDia]).toEqual([[], [], [], []]);
    expect(d.situacao.pendentes).toBe(0);
  });

  it('conta enviadas, com texto e pendentes', () => {
    const funil: FunnelView = {
      ...SAMPLE_FUNNEL,
      pecas: [piece({ id: 'a', requestId: 'r1' }), piece({ id: 'b' }), piece({ id: 'c', tipo: 'isca', texto: 'Pronto' }), piece({ id: 'd', tipo: 'pagina', texto: '  ' })]
    };
    expect(stageDetail(funil, 'atracao').situacao).toMatchObject({ total: 4, enviadas: 1, comTexto: 1, pendentes: 2 });
  });
});

describe('stageCalendar', () => {
  it('mostra a peça fora da faixa como fora da etapa e ignora a sem dia', () => {
    const weeks = stageCalendar([piece({ dia: 9 }), piece({ id: 'x', dia: Number.NaN })], 1, 2);
    expect(weeks.map((w) => w.dias.map((d) => [d.dia, d.naEtapa, d.pecas.length]))).toEqual([
      [
        [1, true, 0],
        [2, true, 0]
      ],
      [[9, false, 1]]
    ]);
  });

  it('sem a faixa da etapa, só os dias com peça', () => {
    expect(stageCalendar([piece({ dia: 8 })], null, null)).toMatchObject([{ numero: 2, dias: [{ dia: 8, naEtapa: true }] }]);
  });
});

describe('chamadas, tipos, situação e medição', () => {
  it('junta chamadas iguais e ignora as vazias', () => {
    expect(stageCtas([piece({ cta: 'Agende' }), piece({ cta: 'Siga' }), piece({ cta: ' siga ' }), piece({ cta: ' ' })])).toEqual([
      { texto: 'Siga', pecas: 2 },
      { texto: 'Agende', pecas: 1 }
    ]);
  });

  it('conta por tipo na ordem do contrato', () => {
    expect(countByKind([piece({ tipo: 'story' }), piece({ tipo: 'feed' }), piece({ tipo: 'story' })]).map((k) => [k.tipo, k.total])).toEqual([
      ['feed', 1],
      ['story', 2]
    ]);
  });

  it('diz o que falta em cada peça', () => {
    expect(situationLabel(piece({}))).toBe('Falta enviar');
    expect(situationLabel(piece({ tipo: 'isca' }))).toBe('Falta o texto');
    expect(pieceSituation(piece({ requestId: 'r' }))).toBe('enviada');
    expect(pieceSituation(piece({ tipo: 'mensagem', texto: 'Oi' }))).toBe('com-texto');
  });

  it('só promete o que os Insights coletam', () => {
    expect(howToMeasure('Alcance e novos seguidores')).toContain('veja alcance.');
    expect(howToMeasure('Salvamentos, compartilhamentos e cliques')).toContain('salvamentos e compartilhamentos');
    expect(howToMeasure('Contatos captados')).toContain('não coleta');
    expect(howToMeasure('  ')).toBe(NO_DATA);
  });
});
