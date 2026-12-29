import { describe, expect, it } from 'vitest';
import { SAMPLE_FUNNEL } from '@/lib/agents/funnel-sample';
import { FUNNEL_STAGES, MAX_SEND_PIECES, type FunnelPieceView, type FunnelState, type FunnelView } from '@/lib/agents/funnel-types';
import {
  DEFAULT_BRIEF_FORM,
  NO_DATA,
  countPieces,
  countsLine,
  dayLabel,
  dayRangeLabel,
  draftOf,
  formatCreated,
  funnelActions,
  funnelStatus,
  groupByStage,
  listLine,
  nextStep,
  pieceActions,
  pieceInStageRange,
  leftoverNote,
  sendBatch,
  textOrNoData,
  validateBrief,
  validatePieceEdit
} from '@/lib/agents/funnel-view';

const piece = (over: Partial<FunnelPieceView> & Pick<FunnelPieceView, 'id'>): FunnelPieceView => ({
  ordem: 0,
  etapa: 'atracao',
  tipo: 'feed',
  titulo: 'Título',
  tema: 'Tema',
  cta: 'Chamada',
  dia: 1,
  texto: null,
  postDate: null,
  postSlot: null,
  requestId: null,
  ...over
});

const funnel = (estado: FunnelState, pecas: FunnelPieceView[] = SAMPLE_FUNNEL.pecas): FunnelView => ({ ...SAMPLE_FUNNEL, estado, pecas });

describe('dias', () => {
  it('escreve "Dia N" e a faixa da etapa', () => {
    expect(dayLabel(12)).toBe('Dia 12');
    expect(dayRangeLabel(1, 10)).toBe('Dias 1 a 10');
    expect(dayRangeLabel(5, 5)).toBe('Dia 5');
  });

  it('dia ou faixa ausente, torta ou fora do intervalo vira "Sem dado"', () => {
    expect(dayLabel(null)).toBe(NO_DATA);
    expect(dayLabel(undefined)).toBe(NO_DATA);
    expect(dayLabel(0)).toBe(NO_DATA);
    expect(dayLabel(Number.NaN)).toBe(NO_DATA);
    expect(dayRangeLabel(null, 10)).toBe(NO_DATA);
    expect(dayRangeLabel(10, 1)).toBe(NO_DATA);
    expect(dayRangeLabel(undefined, undefined)).toBe(NO_DATA);
  });

  it('diz se a peça está dentro da faixa da etapa, e null quando não há faixa', () => {
    const info = { diaInicio: 11, diaFim: 20 };
    expect(pieceInStageRange({ dia: 12 }, info)).toBe(true);
    expect(pieceInStageRange({ dia: 21 }, info)).toBe(false);
    expect(pieceInStageRange({ dia: 12 }, null)).toBeNull();
  });
});

describe('contagens', () => {
  it('separa Instagram, apoio, enviadas e textos escritos', () => {
    const pecas = [
      piece({ id: 'a', tipo: 'feed', requestId: 'req1' }),
      piece({ id: 'b', tipo: 'reel' }),
      piece({ id: 'c', tipo: 'isca', texto: 'Texto pronto' }),
      piece({ id: 'd', tipo: 'mensagem', texto: '   ' }),
      piece({ id: 'e', tipo: 'pagina' })
    ];
    expect(countPieces(pecas)).toEqual({ total: 5, instagram: 2, apoio: 3, enviadas: 1, naoEnviadas: 1, comTexto: 1 });
  });

  it('o exemplo tem 4 peças do Instagram ou de apoio e nenhuma enviada', () => {
    expect(countPieces(SAMPLE_FUNNEL.pecas)).toEqual({ total: 4, instagram: 3, apoio: 1, enviadas: 0, naoEnviadas: 3, comTexto: 0 });
  });

  it('lista ausente conta zero', () => {
    expect(countPieces(null).total).toBe(0);
    expect(countPieces(undefined).total).toBe(0);
  });

  it('escreve a linha das contagens com singular e plural', () => {
    expect(countsLine(countPieces(SAMPLE_FUNNEL.pecas))).toBe('4 peças · 3 no Instagram · 1 de apoio');
    expect(countsLine(countPieces([piece({ id: 'a', requestId: 'r' })]))).toBe('1 peça · 1 no Instagram · 1 enviada');
    expect(countsLine(countPieces([]))).toBe('Nenhuma peça');
  });

  it('a linha da lista usa "Sem dado" quando o número falta', () => {
    expect(listLine({ totalPecas: 6, enviadas: 2 })).toBe('6 peças · 2 enviadas');
    expect(listLine({ totalPecas: 1, enviadas: 1 })).toBe('1 peça · 1 enviada');
    expect(listLine({ totalPecas: 3, enviadas: 0 })).toBe('3 peças · 0 enviadas');
    expect(listLine({ totalPecas: undefined as unknown as number, enviadas: 0 })).toBe(NO_DATA);
    expect(listLine({ totalPecas: 3, enviadas: null as unknown as number })).toBe('3 peças');
  });

  it('formata a data de criação no fuso de São Paulo', () => {
    expect(formatCreated('2026-12-17T12:00:00.000Z')).toBe('17/12/2026');
    expect(formatCreated('2026-12-17T01:00:00.000Z')).toBe('16/12/2026');
    expect(formatCreated(null)).toBe(NO_DATA);
    expect(formatCreated('não é data')).toBe(NO_DATA);
  });

  it('textOrNoData apara e troca vazio por "Sem dado"', () => {
    expect(textOrNoData('  oi ')).toBe('oi');
    expect(textOrNoData('   ')).toBe(NO_DATA);
    expect(textOrNoData(undefined)).toBe(NO_DATA);
    expect(textOrNoData(5)).toBe(NO_DATA);
  });
});

describe('groupByStage', () => {
  it('traz sempre as quatro etapas na ordem da jornada', () => {
    const groups = groupByStage(SAMPLE_FUNNEL);
    expect(groups.map((g) => g.etapa)).toEqual([...FUNNEL_STAGES]);
    expect(groups.map((g) => g.label)).toEqual(['Atração', 'Interesse', 'Decisão', 'Relacionamento']);
    expect(groups[0]).toMatchObject({ faixa: 'Dias 1 a 10', metrica: 'Alcance e novos seguidores' });
    expect(groups.map((g) => g.pecas.length)).toEqual([1, 1, 1, 1]);
  });

  it('põe cada peça na sua etapa, por dia e depois pela ordem', () => {
    const pecas = [
      piece({ id: 'tarde', etapa: 'interesse', dia: 15, ordem: 0 }),
      piece({ id: 'cedo', etapa: 'interesse', dia: 11, ordem: 3 }),
      piece({ id: 'empate-b', etapa: 'interesse', dia: 13, ordem: 2 }),
      piece({ id: 'empate-a', etapa: 'interesse', dia: 13, ordem: 1 }),
      piece({ id: 'sem-dia', etapa: 'interesse', dia: undefined as unknown as number, ordem: 4 })
    ];
    const interesse = groupByStage({ etapas: SAMPLE_FUNNEL.etapas, pecas }).find((g) => g.etapa === 'interesse')!;
    expect(interesse.pecas.map((p) => p.id)).toEqual(['cedo', 'empate-a', 'empate-b', 'tarde', 'sem-dia']);
  });

  it('não muda a lista de peças recebida', () => {
    const pecas = [piece({ id: 'b', dia: 5 }), piece({ id: 'a', dia: 2 })];
    groupByStage({ etapas: [], pecas });
    expect(pecas.map((p) => p.id)).toEqual(['b', 'a']);
  });

  it('etapa que falta na resposta aparece com "Sem dado"', () => {
    const [atracao, interesse] = groupByStage({ etapas: SAMPLE_FUNNEL.etapas.filter((e) => e.etapa === 'atracao'), pecas: [] });
    expect(atracao.objetivo).not.toBe(NO_DATA);
    expect(interesse).toMatchObject({ info: null, objetivo: NO_DATA, mensagem: NO_DATA, metrica: NO_DATA, faixa: NO_DATA });
  });

  it('conta as peças de cada etapa', () => {
    const pecas = [piece({ id: 'a', etapa: 'decisao', requestId: 'r' }), piece({ id: 'b', etapa: 'decisao' })];
    const decisao = groupByStage({ etapas: [], pecas }).find((g) => g.etapa === 'decisao')!;
    expect(decisao.counts).toMatchObject({ total: 2, enviadas: 1, naoEnviadas: 1 });
  });
});

describe('estado do funil', () => {
  it('traduz o estado em rótulo e tom', () => {
    expect(funnelStatus('rascunho')).toEqual({ estado: 'rascunho', label: 'Aguardando você', tone: 'espera' });
    expect(funnelStatus('aprovado')).toMatchObject({ label: 'Aprovado', tone: 'ok' });
    expect(funnelStatus('arquivado')).toMatchObject({ label: 'Arquivado', tone: 'neutro' });
    expect(funnelStatus(undefined)).toEqual({ estado: null, label: NO_DATA, tone: 'neutro' });
  });

  it('rascunho edita e arquiva; arquivado é só leitura; estado ausente não permite nada', () => {
    expect(funnelActions('rascunho')).toEqual({ editar: true, arquivar: true, somenteLeitura: false });
    expect(funnelActions('aprovado')).toEqual({ editar: true, arquivar: true, somenteLeitura: false });
    expect(funnelActions('arquivado')).toEqual({ editar: false, arquivar: false, somenteLeitura: true });
    expect(funnelActions(null).somenteLeitura).toBe(true);
  });
});

describe('pieceActions', () => {
  const feed = piece({ id: 'f', tipo: 'feed' });
  const isca = piece({ id: 'i', tipo: 'isca' });

  it('rascunho edita, mas não envia nem escreve, e explica o motivo', () => {
    expect(pieceActions('rascunho', feed)).toMatchObject({ editar: true, enviar: false, escrever: false });
    expect(pieceActions('rascunho', isca)).toMatchObject({ editar: true, enviar: false, escrever: false });
    expect(pieceActions('rascunho', feed).motivo).toMatch(/Aprovações/);
  });

  it('aprovado envia peça do Instagram e manda escrever peça de apoio', () => {
    expect(pieceActions('aprovado', feed)).toMatchObject({ editar: true, enviar: true, escrever: false, apoio: false, motivo: null });
    expect(pieceActions('aprovado', isca)).toMatchObject({ editar: true, enviar: false, escrever: true, apoio: true });
  });

  it('peça já enviada não se edita nem se envia de novo', () => {
    const enviada = piece({ id: 'e', tipo: 'reel', requestId: 'req1' });
    expect(pieceActions('aprovado', enviada)).toMatchObject({ enviada: true, editar: false, enviar: false });
    expect(pieceActions('aprovado', enviada).motivo).toMatch(/Já enviada/);
  });

  it('peça de apoio com texto continua podendo ser reescrita', () => {
    expect(pieceActions('aprovado', piece({ id: 'i', tipo: 'pagina', texto: 'Texto' }))).toMatchObject({ temTexto: true, escrever: true });
  });

  it('arquivado não permite nada', () => {
    expect(pieceActions('arquivado', feed)).toMatchObject({ editar: false, enviar: false, escrever: false, motivo: 'Funil arquivado: só leitura.' });
    expect(pieceActions('arquivado', isca)).toMatchObject({ editar: false, enviar: false, escrever: false });
  });

  it('estado ausente não libera nada', () => {
    expect(pieceActions(undefined, feed)).toMatchObject({ editar: false, enviar: false, escrever: false, motivo: NO_DATA });
  });
});

describe('leftoverNote', () => {
  it('concorda no singular e no plural', () => {
    expect(leftoverNote(1)).toBe('a outra fica para o próximo');
    expect(leftoverNote(2)).toBe('as outras 2 ficam para o próximo');
  });
});

describe('sendBatch', () => {
  it('funil aprovado envia as peças do Instagram que faltam, na ordem do funil, sem as de apoio', () => {
    const batch = sendBatch(funnel('aprovado'));
    expect(batch).toMatchObject({ ids: ['p0', 'p1', 'p3'], total: 3, limitado: false, podeEnviar: true, motivo: null });
    expect(batch.rotulo).toBe('Enviar 3 peças à agência');
  });

  it('só as de uma etapa', () => {
    const batch = sendBatch(funnel('aprovado'), 'interesse');
    expect(batch.ids).toEqual(['p1']);
    expect(batch.rotulo).toBe('Enviar 1 peça desta etapa');
    expect(sendBatch(funnel('aprovado'), 'decisao')).toMatchObject({ podeEnviar: false, motivo: 'Nenhuma peça do Instagram desta etapa.' });
  });

  it('já enviadas ficam de fora; sem nada a enviar explica', () => {
    const sent = SAMPLE_FUNNEL.pecas.map((p) => (p.tipo === 'mensagem' ? p : { ...p, requestId: `req_${p.id}` }));
    expect(sendBatch(funnel('aprovado', sent))).toMatchObject({ ids: [], podeEnviar: false, motivo: 'Todas as peças do Instagram do funil já foram enviadas.' });
    const half = SAMPLE_FUNNEL.pecas.map((p) => (p.id === 'p0' ? { ...p, requestId: 'req' } : p));
    expect(sendBatch(funnel('aprovado', half)).ids).toEqual(['p1', 'p3']);
  });

  it('funil rascunho, arquivado ou sem estado não envia', () => {
    expect(sendBatch(funnel('rascunho'))).toMatchObject({ podeEnviar: false, ids: [], total: 3 });
    expect(sendBatch(funnel('rascunho')).motivo).toMatch(/Aprove/);
    expect(sendBatch(funnel('arquivado')).motivo).toMatch(/arquivado/);
    expect(sendBatch({ estado: undefined as unknown as FunnelState, pecas: SAMPLE_FUNNEL.pecas }).podeEnviar).toBe(false);
  });

  it('limita cada envio ao máximo e avisa que sobram peças', () => {
    const many = Array.from({ length: MAX_SEND_PIECES + 3 }, (_, i) => piece({ id: `m${i}`, ordem: i }));
    const batch = sendBatch(funnel('aprovado', many));
    expect(batch.ids).toHaveLength(MAX_SEND_PIECES);
    expect(batch).toMatchObject({ total: MAX_SEND_PIECES + 3, limitado: true, podeEnviar: true });
    expect(batch.ids[0]).toBe('m0');
  });

  it('funil sem peça do Instagram diz isso', () => {
    expect(sendBatch(funnel('aprovado', [piece({ id: 'i', tipo: 'isca' })]))).toMatchObject({ podeEnviar: false, motivo: 'Nenhuma peça do Instagram do funil.' });
  });
});

describe('nextStep', () => {
  it('rascunho manda aprovar na caixa de Aprovações', () => {
    const step = nextStep(funnel('rascunho'));
    expect(step.kind).toBe('aprovar');
    expect(step.message).toContain('Aprove na caixa de Aprovações');
    expect(step).toMatchObject({ href: '/aprovacoes', linkLabel: 'Abrir Aprovações' });
  });

  it('aprovado com peças por enviar manda enviar à agência', () => {
    const step = nextStep(funnel('aprovado'));
    expect(step.kind).toBe('enviar');
    expect(step.message).toContain('Envie as peças à agência');
    expect(step.message).toContain('3 peças do Instagram esperam');
  });

  it('uma só peça por enviar usa o singular', () => {
    const one = [piece({ id: 'a' }), piece({ id: 'b', requestId: 'r' })];
    expect(nextStep(funnel('aprovado', one)).message).toContain('1 peça do Instagram espera');
  });

  it('com tudo enviado, falta o texto das peças de apoio', () => {
    const sent = SAMPLE_FUNNEL.pecas.map((p) => (p.tipo === 'mensagem' ? p : { ...p, requestId: 'r' }));
    const step = nextStep(funnel('aprovado', sent));
    expect(step.kind).toBe('escrever');
    expect(step.message).toContain('1 peça de apoio ainda não tem texto');
  });

  it('com tudo feito leva para os pedidos', () => {
    const done = SAMPLE_FUNNEL.pecas.map((p) => (p.tipo === 'mensagem' ? { ...p, texto: 'Olá' } : { ...p, requestId: 'r' }));
    expect(nextStep(funnel('aprovado', done))).toMatchObject({ kind: 'acompanhar', href: '/?modo=pedir' });
  });

  it('arquivado é só leitura e funil aprovado sem peças não inventa tarefa', () => {
    expect(nextStep(funnel('arquivado'))).toMatchObject({ kind: 'arquivado', href: null });
    expect(nextStep(funnel('aprovado', []))).toMatchObject({ kind: 'vazio', href: null });
  });
});

describe('validateBrief', () => {
  const ok = { ...DEFAULT_BRIEF_FORM, objetivo: '  Captar contatos ', oferta: 'Consulta gratuita' };

  it('os valores padrão são 30 dias, ritmo normal e objetivo "leads"', () => {
    expect(DEFAULT_BRIEF_FORM).toMatchObject({ tipo: 'leads', duracaoDias: '30', ritmo: 'normal' });
  });

  it('monta o briefing aparado e deixa de fora os opcionais vazios', () => {
    const r = validateBrief(ok);
    expect(r).toEqual({ ok: true, brief: { objetivo: 'Captar contatos', tipo: 'leads', oferta: 'Consulta gratuita', duracaoDias: 30, ritmo: 'normal' } });
  });

  it('leva público e observações quando preenchidos', () => {
    const r = validateBrief({ ...ok, publico: ' Contadores ', observacoes: 'Sem preço', duracaoDias: '14', ritmo: 'intenso', tipo: 'vendas' });
    expect(r).toEqual({
      ok: true,
      brief: { objetivo: 'Captar contatos', tipo: 'vendas', oferta: 'Consulta gratuita', publico: 'Contadores', duracaoDias: 14, ritmo: 'intenso', observacoes: 'Sem preço' }
    });
  });

  it('exige objetivo e oferta, com mensagem em português', () => {
    const r = validateBrief(DEFAULT_BRIEF_FORM);
    expect(r).toEqual({ ok: false, errors: { objetivo: 'Conte o que o funil deve conseguir.', oferta: 'Diga o que a empresa oferece no fim do funil.' } });
  });

  it('confere a duração de 7 a 60 dias inteiros', () => {
    for (const bad of ['6', '61', '0', '-3', '10,5', 'abc', '1e1']) {
      const r = validateBrief({ ...ok, duracaoDias: bad });
      expect(r.ok, bad).toBe(false);
      if (!r.ok) expect(r.errors.duracaoDias).toBe('A duração vai de 7 a 60 dias.');
    }
    const empty = validateBrief({ ...ok, duracaoDias: '  ' });
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.errors.duracaoDias).toContain('Informe a duração');
    expect(validateBrief({ ...ok, duracaoDias: '7' }).ok).toBe(true);
    expect(validateBrief({ ...ok, duracaoDias: '60' }).ok).toBe(true);
  });

  it('recusa texto acima do limite', () => {
    const r = validateBrief({ ...ok, objetivo: 'a'.repeat(301), oferta: 'b'.repeat(301), publico: 'c'.repeat(301), observacoes: 'd'.repeat(1001) });
    expect(r).toEqual({
      ok: false,
      errors: { objetivo: 'Use no máximo 300 caracteres.', oferta: 'Use no máximo 300 caracteres.', publico: 'Use no máximo 300 caracteres.', observacoes: 'Use no máximo 1000 caracteres.' }
    });
    expect(validateBrief({ ...ok, objetivo: 'a'.repeat(300) }).ok).toBe(true);
  });
});

describe('validatePieceEdit', () => {
  const original = piece({ id: 'p9', titulo: 'Título', tema: 'Tema', cta: 'Chamada', dia: 5 });

  it('devolve só os campos que mudaram', () => {
    const r = validatePieceEdit(original, { ...draftOf(original), titulo: '  Novo título ', dia: '8' }, 30);
    expect(r).toEqual({ ok: true, edit: { id: 'p9', titulo: 'Novo título', dia: 8 } });
  });

  it('sem mudança não há o que mandar', () => {
    expect(validatePieceEdit(original, draftOf(original), 30)).toEqual({ ok: true, edit: null });
    expect(validatePieceEdit(original, { ...draftOf(original), tema: ' Tema ' }, 30)).toEqual({ ok: true, edit: null });
  });

  it('exige título, tema e chamada', () => {
    const r = validatePieceEdit(original, { titulo: ' ', tema: '', cta: '', dia: '5' }, 30);
    expect(r).toEqual({
      ok: false,
      errors: { titulo: 'Dê um título à peça.', tema: 'Diga sobre o que é a peça.', cta: 'Escreva a chamada para ação (o que a pessoa deve fazer).' }
    });
  });

  it('o dia vai de 1 até a duração do funil', () => {
    for (const bad of ['0', '31', '2,5', 'x', '-1']) {
      const r = validatePieceEdit(original, { ...draftOf(original), dia: bad }, 30);
      expect(r.ok, bad).toBe(false);
      if (!r.ok) expect(r.errors.dia).toBe('O dia vai de 1 a 30.');
    }
    const empty = validatePieceEdit(original, { ...draftOf(original), dia: '' }, 30);
    if (!empty.ok) expect(empty.errors.dia).toBe('Informe o dia da peça.');
    expect(validatePieceEdit(original, { ...draftOf(original), dia: '30' }, 30).ok).toBe(true);
  });

  it('sem a duração do funil vale o máximo de 60 dias', () => {
    expect(validatePieceEdit(original, { ...draftOf(original), dia: '60' }).ok).toBe(true);
    expect(validatePieceEdit(original, { ...draftOf(original), dia: '61' }).ok).toBe(false);
  });

  it('recusa texto acima do limite', () => {
    const r = validatePieceEdit(original, { titulo: 'a'.repeat(201), tema: 'b'.repeat(501), cta: 'c'.repeat(201), dia: '5' }, 30);
    expect(r).toEqual({ ok: false, errors: { titulo: 'Use no máximo 200 caracteres.', tema: 'Use no máximo 500 caracteres.', cta: 'Use no máximo 200 caracteres.' } });
  });

  it('draftOf copia os campos como texto e usa vazio no que falta', () => {
    expect(draftOf(original)).toEqual({ titulo: 'Título', tema: 'Tema', cta: 'Chamada', dia: '5' });
    expect(draftOf({ titulo: 'a', tema: 'b', cta: 'c', dia: null as unknown as number }).dia).toBe('');
  });
});
