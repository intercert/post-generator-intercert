import { describe, expect, it } from 'vitest';
import { EMPTY_DAILY, type AudienceRow, type DailyRow } from '@/lib/publishing/account-insights-types';
import { EMPTY_MEDIA_VALUES } from '@/lib/publishing/media-types';
import type { MediaPostView } from '@/lib/publishing/media-view';
import {
  buildReport,
  closedMonths,
  closedWeeks,
  CSV_BOM,
  csvCell,
  daysBetween,
  isRealDay,
  monthLabel,
  percentChange,
  previousPeriod,
  reportFileName,
  reportPagePath,
  reportQuery,
  saoPauloDayOf,
  reportToCsv,
  resolvePeriod,
  type Report,
  type ReportInput,
  type ReportPeriod
} from '@/lib/reports';

const NOW = new Date('2026-12-16T15:00:00Z');
const TODAY = '2026-12-16';

const day = (d: string, over: Partial<DailyRow> = {}): DailyRow => ({ ...EMPTY_DAILY, day: d, collectedAt: NOW, provisional: false, followersCount: null, motivo: null, ...over });

/** Uma linha por dia de `from` a `to`, com o alcance e as interações dados. */
function rowsFor(from: string, to: string, over: (d: string) => Partial<DailyRow>): DailyRow[] {
  const out: DailyRow[] = [];
  for (let d = from; d <= to; d = new Date(Date.parse(`${d}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)) out.push(day(d, over(d)));
  return out;
}

const post = (id: string, publishedAt: string, over: Partial<MediaPostView> & { reach?: number | null; interactions?: number | null } = {}): MediaPostView => {
  const { reach = 100, interactions = 10, ...rest } = over;
  return {
    id,
    tipo: 'FEED',
    origem: 'instagram',
    publishedAt,
    legenda: `Legenda ${id}`,
    permalink: `https://www.instagram.com/p/${id}/`,
    thumbnail: null,
    ultima: reach === null ? null : { collectedAt: NOW.toISOString(), valores: { ...EMPTY_MEDIA_VALUES, reach, totalInteractions: interactions }, aviso: null },
    tentativa: null,
    serie: [],
    ...rest
  };
};

const period = (inicio: string, fim: string): ReportPeriod => ({ inicio, fim, dias: daysBetween(inicio, fim) });

function input(over: Partial<ReportInput> = {}): ReportInput {
  const periodo = over.periodo ?? period('2026-11-01', '2026-11-30');
  return {
    tipo: 'mensal',
    periodo,
    anterior: previousPeriod(periodo),
    conta: { conectada: true, username: 'intercertsolucoes', estado: 'conectada' },
    rows: [],
    audience: null,
    media: [],
    now: NOW,
    ...over
  };
}

describe('datas e períodos', () => {
  it('reconhece só dias reais do calendário', () => {
    expect(isRealDay('2026-02-28')).toBe(true);
    expect(isRealDay('2028-02-29')).toBe(true);
    expect(isRealDay('2026-02-29')).toBe(false);
    expect(isRealDay('2026-13-01')).toBe(false);
    expect(isRealDay('16/12/2026')).toBe(false);
    expect(isRealDay('2026-1-5')).toBe(false);
    expect(isRealDay(undefined)).toBe(false);
    expect(isRealDay(20261201)).toBe(false);
  });

  it('conta os dias de um intervalo com os dois extremos', () => {
    expect(daysBetween('2026-11-01', '2026-11-30')).toBe(30);
    expect(daysBetween('2026-12-16', '2026-12-16')).toBe(1);
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(4);
  });

  it('o período anterior tem o mesmo tamanho e termina na véspera', () => {
    expect(previousPeriod(period('2026-11-01', '2026-11-30'))).toEqual({ inicio: '2026-10-02', fim: '2026-10-31', dias: 30 });
    expect(previousPeriod(period('2026-12-09', '2026-12-15'))).toEqual({ inicio: '2026-12-02', fim: '2026-12-08', dias: 7 });
    expect(previousPeriod(period('2026-03-01', '2026-03-31'))).toEqual({ inicio: '2026-01-29', fim: '2026-02-28', dias: 31 });
  });

  it('mensal: aceita um mês inteiro fechado', () => {
    const r = resolvePeriod({ tipo: 'mensal', inicio: '2026-11-01', fim: '2026-11-30', today: TODAY });
    expect(r).toEqual({ ok: true, periodo: { inicio: '2026-11-01', fim: '2026-11-30', dias: 30 }, anterior: { inicio: '2026-10-02', fim: '2026-10-31', dias: 30 } });
  });

  it('mensal: recusa mês parcial, mês que não acabou e começo fora do dia 1', () => {
    expect(resolvePeriod({ tipo: 'mensal', inicio: '2026-11-01', fim: '2026-11-29', today: TODAY })).toMatchObject({ ok: false, error: expect.stringContaining('primeiro ao último dia') });
    expect(resolvePeriod({ tipo: 'mensal', inicio: '2026-11-02', fim: '2026-11-30', today: TODAY })).toMatchObject({ ok: false });
    expect(resolvePeriod({ tipo: 'mensal', inicio: '2026-12-01', fim: '2026-12-31', today: TODAY })).toMatchObject({ ok: false, error: expect.stringContaining('só vai até ontem') });
  });

  it('semanal: 7 dias que terminam até ontem', () => {
    expect(resolvePeriod({ tipo: 'semanal', inicio: '2026-12-09', fim: '2026-12-15', today: TODAY })).toMatchObject({ ok: true, periodo: { dias: 7 } });
    expect(resolvePeriod({ tipo: 'semanal', inicio: '2026-12-08', fim: '2026-12-15', today: TODAY })).toMatchObject({ ok: false, error: expect.stringContaining('7 dias') });
    // O dia de hoje ainda não fechou
    expect(resolvePeriod({ tipo: 'semanal', inicio: '2026-12-10', fim: '2026-12-16', today: TODAY })).toMatchObject({ ok: false, error: expect.stringContaining('ontem') });
  });

  it('campanha: de data a data, de um dia até 366', () => {
    expect(resolvePeriod({ tipo: 'campanha', inicio: '2026-12-10', fim: '2026-12-10', today: TODAY })).toMatchObject({ ok: true, periodo: { dias: 1 } });
    expect(resolvePeriod({ tipo: 'campanha', inicio: '2025-12-15', fim: '2026-12-15', today: TODAY })).toMatchObject({ ok: true, periodo: { dias: 366 } });
    expect(resolvePeriod({ tipo: 'campanha', inicio: '2025-12-14', fim: '2026-12-15', today: TODAY })).toMatchObject({ ok: false, error: expect.stringContaining('366') });
  });

  it('valida tipo, datas faltando, formato, data inexistente e ordem', () => {
    const base = { inicio: '2026-12-01', fim: '2026-12-10', today: TODAY };
    expect(resolvePeriod({ ...base, tipo: 'anual' })).toEqual({ ok: false, error: 'Tipo de relatório inválido. Use mensal, semanal ou campanha.' });
    expect(resolvePeriod({ ...base, tipo: null })).toMatchObject({ ok: false });
    expect(resolvePeriod({ ...base, tipo: 'campanha', inicio: null })).toEqual({ ok: false, error: 'Informe a data inicial (inicio=AAAA-MM-DD).' });
    expect(resolvePeriod({ ...base, tipo: 'campanha', fim: '' })).toEqual({ ok: false, error: 'Informe a data final (fim=AAAA-MM-DD).' });
    expect(resolvePeriod({ ...base, tipo: 'campanha', inicio: '01/12/2026' })).toEqual({ ok: false, error: 'A data inicial não é válida. Use o formato AAAA-MM-DD.' });
    expect(resolvePeriod({ ...base, tipo: 'campanha', fim: '2026-02-30' })).toEqual({ ok: false, error: 'A data final não é válida. Use o formato AAAA-MM-DD.' });
    expect(resolvePeriod({ ...base, tipo: 'campanha', inicio: '2026-12-11', fim: '2026-12-10' })).toEqual({ ok: false, error: 'A data inicial vem depois da data final.' });
    expect(resolvePeriod({ ...base, tipo: 'campanha', fim: '2026-12-16' })).toMatchObject({ ok: false, error: expect.stringContaining('ontem') });
    expect(resolvePeriod({ ...base, tipo: 'campanha', fim: '2027-01-01' })).toMatchObject({ ok: false });
  });

  it('lista os últimos meses fechados, do mais recente ao mais antigo', () => {
    expect(closedMonths('2026-12-16', 3)).toEqual([
      { tipo: 'mensal', inicio: '2026-11-01', fim: '2026-11-30', titulo: 'Novembro de 2026' },
      { tipo: 'mensal', inicio: '2026-10-01', fim: '2026-10-31', titulo: 'Outubro de 2026' },
      { tipo: 'mensal', inicio: '2026-09-01', fim: '2026-09-30', titulo: 'Setembro de 2026' }
    ]);
    // Dia 1: o mês que acabou ontem já está fechado
    expect(closedMonths('2026-12-01', 1)[0]).toMatchObject({ inicio: '2026-11-01', fim: '2026-11-30' });
    // Virada de ano e fevereiro de ano bissexto
    expect(closedMonths('2027-02-10', 3).map((m) => [m.inicio, m.fim])).toEqual([
      ['2027-01-01', '2027-01-31'],
      ['2026-12-01', '2026-12-31'],
      ['2026-11-01', '2026-11-30']
    ]);
    expect(closedMonths('2028-03-05', 1)[0].fim).toBe('2028-02-29');
    // Toda opção passa pela mesma validação da rota
    for (const m of closedMonths(TODAY, 3)) expect(resolvePeriod({ tipo: m.tipo, inicio: m.inicio, fim: m.fim, today: TODAY }).ok).toBe(true);
  });

  it('lista as últimas semanas fechadas, a mais recente termina ontem', () => {
    const weeks = closedWeeks('2026-12-16', 4);
    expect(weeks.map((w) => [w.inicio, w.fim])).toEqual([
      ['2026-12-09', '2026-12-15'],
      ['2026-12-02', '2026-12-08'],
      ['2026-11-25', '2026-12-01'],
      ['2026-11-18', '2026-11-24']
    ]);
    expect(weeks[0].titulo).toBe('09/12/2026 a 15/12/2026');
    for (const w of weeks) expect(resolvePeriod({ tipo: w.tipo, inicio: w.inicio, fim: w.fim, today: TODAY }).ok).toBe(true);
  });

  it('nomeia o mês em português com acento', () => {
    expect(monthLabel('2026-03-01')).toBe('Março de 2026');
  });
});

describe('o relatório', () => {
  it('soma alcance e interações do período e compara com o período anterior', () => {
    const rows = [
      ...rowsFor('2026-10-02', '2026-10-31', () => ({ reach: 100, totalInteractions: 10 })),
      ...rowsFor('2026-11-01', '2026-11-30', () => ({ reach: 150, totalInteractions: 12 }))
    ];
    const r = buildReport(input({ rows }));
    expect(r.semDados).toBe(false);
    expect(r.alcance).toEqual({ total: 4500, anterior: 3000, variacaoPercent: 50, diasComDado: 30, diasComDadoAnterior: 30 });
    expect(r.interacoes).toMatchObject({ total: 360, anterior: 300, diasComDado: 30 });
    expect(r.interacoes.variacaoPercent).toBeCloseTo(20);
    expect(r.periodo).toEqual({ inicio: '2026-11-01', fim: '2026-11-30', dias: 30 });
    expect(r.anterior).toEqual({ inicio: '2026-10-02', fim: '2026-10-31', dias: 30 });
    expect(r.titulo).toBe('Relatório mensal: Novembro de 2026');
    expect(r.dias).toHaveLength(30);
  });

  it('dia sem dado não conta como zero nem como queda', () => {
    // Anterior completo; atual com só 10 dias, todos iguais ao anterior: a variação é 0%, não -67%
    const rows = [
      ...rowsFor('2026-12-02', '2026-12-08', () => ({ reach: 100 })),
      ...rowsFor('2026-12-09', '2026-12-11', () => ({ reach: 100 })),
      day('2026-12-12', { reach: null }),
      ...rowsFor('2026-12-13', '2026-12-15', () => ({ reach: 100 }))
    ];
    const r = buildReport(input({ tipo: 'semanal', periodo: period('2026-12-09', '2026-12-15'), rows }));
    expect(r.alcance.total).toBe(600);
    expect(r.alcance.diasComDado).toBe(6);
    expect(r.alcance.variacaoPercent).toBe(0);
    // Os dias sem linha e o dia com número nulo aparecem como nulo na série, nunca 0
    expect(r.dias.find((d) => d.dia === '2026-12-12')?.alcance).toBeNull();
    expect(r.avisos.join(' ')).toContain('sem dado de alcance');
  });

  it('um zero que a Meta mandou é zero de verdade', () => {
    const r = buildReport(input({ rows: [day('2026-11-05', { reach: 0, totalInteractions: 0 })] }));
    expect(r.alcance.total).toBe(0);
    expect(r.alcance.diasComDado).toBe(1);
    expect(r.dias.find((d) => d.dia === '2026-11-05')?.alcance).toBe(0);
  });

  it('sem nenhum dia com dado, o total é nulo e a variação não existe', () => {
    const r = buildReport(input({ rows: [day('2026-11-05', { reach: null }), ...rowsFor('2026-10-02', '2026-10-31', () => ({ reach: 5 }))] }));
    expect(r.alcance.total).toBeNull();
    expect(r.alcance.anterior).toBe(150);
    expect(r.alcance.variacaoPercent).toBeNull();
    expect(r.semDados).toBe(false);
  });

  it('período anterior sem dado: mostra o atual e deixa a variação em branco', () => {
    const r = buildReport(input({ rows: rowsFor('2026-11-01', '2026-11-30', () => ({ reach: 10 })) }));
    expect(r.alcance.total).toBe(300);
    expect(r.alcance.anterior).toBeNull();
    expect(r.alcance.variacaoPercent).toBeNull();
  });

  it('sem nenhuma linha no período, diz que não há dados', () => {
    const r = buildReport(input());
    expect(r.semDados).toBe(true);
    expect(r.alcance.total).toBeNull();
    expect(r.seguidores.ganhos).toBeNull();
    expect(r.melhorPost).toBeNull();
    expect(r.publicacoes).toBeNull();
    // Linhas só do período anterior não bastam
    const onlyPrevious = buildReport(input({ rows: rowsFor('2026-10-02', '2026-10-31', () => ({ reach: 5 })) }));
    expect(onlyPrevious.semDados).toBe(true);
  });

  it('um post publicado no período já basta para o relatório existir', () => {
    const r = buildReport(input({ media: [post('a', '2026-11-10T15:00:00Z', { reach: null })] }));
    expect(r.semDados).toBe(false);
    expect(r.publicacoes?.total).toBe(1);
    expect(r.melhorPost).toBeNull();
    expect(r.publicacoes?.semNumeros).toBe(1);
    expect(r.avisos.join(' ')).toContain('ainda não tem número de alcance');
  });

  it('conta desconectada: sem dados e com aviso', () => {
    const r = buildReport(input({ conta: { conectada: false, username: null, estado: null } }));
    expect(r.semDados).toBe(true);
    expect(r.avisos[0]).toContain('não está conectada');
  });

  it('token recusado: avisa que os números são da última coleta, sem mais nada além do estado', () => {
    const r = buildReport(input({ conta: { conectada: true, username: 'conta', estado: 'vencida' }, rows: rowsFor('2026-11-01', '2026-11-30', () => ({ reach: 1 })) }));
    expect(r.avisos.join(' ')).toContain('vencida');
    expect(JSON.stringify(r)).not.toMatch(/token/i);
  });

  describe('seguidores ganhos', () => {
    it('usa o último menos o primeiro dia com o total de seguidores', () => {
      const rows = [day('2026-11-03', { followersCount: 1000, newFollowers: 1 }), day('2026-11-10', { newFollowers: 5 }), day('2026-11-29', { followersCount: 1090, newFollowers: 2 })];
      const r = buildReport(input({ rows }));
      expect(r.seguidores).toEqual({ ganhos: 90, anterior: null, variacaoPercent: null, fonte: 'total', totalAtual: 1090 });
    });

    it('com um só dia com o total, soma os seguidores novos de cada dia', () => {
      const rows = [
        day('2026-11-03', { newFollowers: 4 }),
        day('2026-11-04', { newFollowers: null }),
        day('2026-11-29', { newFollowers: 6, followersCount: 1090 }),
        day('2026-10-10', { newFollowers: 5 })
      ];
      const r = buildReport(input({ rows }));
      expect(r.seguidores.fonte).toBe('novos');
      expect(r.seguidores.ganhos).toBe(10);
      expect(r.seguidores.anterior).toBe(5);
      expect(r.seguidores.variacaoPercent).toBe(100);
      expect(r.seguidores.totalAtual).toBe(1090);
    });

    it('perda de seguidores aparece como número negativo; sem dado, nulo', () => {
      const lost = buildReport(input({ rows: [day('2026-11-03', { followersCount: 1000 }), day('2026-11-29', { followersCount: 980 })] }));
      expect(lost.seguidores.ganhos).toBe(-20);
      const none = buildReport(input({ rows: [day('2026-11-03', { reach: 1 })] }));
      expect(none.seguidores).toEqual({ ganhos: null, anterior: null, variacaoPercent: null, fonte: null, totalAtual: null });
    });
  });

  describe('publicações e melhor post', () => {
    const media = [
      post('r1', '2026-11-05T22:00:00Z', { tipo: 'REELS', reach: 900, legenda: 'Reel campeão' }),
      post('f1', '2026-11-12T15:00:00Z', { reach: 300 }),
      post('f2', '2026-11-20T15:00:00Z', { reach: 300 }),
      post('c1', '2026-11-25T15:00:00Z', { tipo: 'CAROUSEL', reach: null }),
      post('fora', '2026-12-01T15:00:00Z', { reach: 5000 }),
      post('ant', '2026-10-15T15:00:00Z', { reach: 50 })
    ];

    it('conta as publicações por tipo, só as do período', () => {
      const r = buildReport(input({ media }));
      expect(r.publicacoes).toEqual({
        total: 4,
        anterior: 1,
        porTipo: [
          { tipo: 'reel', rotulo: 'Reel', quantidade: 1 },
          { tipo: 'feed', rotulo: 'Feed', quantidade: 2 },
          { tipo: 'carrossel', rotulo: 'Carrossel', quantidade: 1 }
        ],
        semNumeros: 1
      });
    });

    it('o melhor post é o de maior alcance do período', () => {
      const r = buildReport(input({ media }));
      expect(r.melhorPost).toEqual({
        id: 'r1',
        titulo: 'Reel campeão',
        data: '05/11/2026',
        hora: '19h',
        tipo: 'Reel',
        alcance: 900,
        interacoes: 10,
        link: 'https://www.instagram.com/p/r1/'
      });
    });

    it('empate no alcance fica com o post mais recente; alcance zero nunca é o melhor', () => {
      const tie = buildReport(input({ media: [post('velho', '2026-11-02T15:00:00Z', { reach: 70 }), post('novo', '2026-11-09T15:00:00Z', { reach: 70 })] }));
      expect(tie.melhorPost?.id).toBe('novo');
      const zero = buildReport(input({ media: [post('z', '2026-11-02T15:00:00Z', { reach: 0 })] }));
      expect(zero.melhorPost).toBeNull();
    });

    it('o dia do post é o de São Paulo: 23h30 do dia 30 e 00h30 do dia 1 caem no dia certo', () => {
      // 2026-12-01T02:30Z = 30/11 às 23h30 em São Paulo (fica em novembro); 2026-12-01T03:30Z = 1/12 às 00h30
      const r = buildReport(input({ media: [post('nov', '2026-12-01T02:30:00Z'), post('dez', '2026-12-01T03:30:00Z')] }));
      expect(r.publicacoes?.total).toBe(1);
      expect(r.melhorPost?.id).toBe('nov');
    });

    it('só endereço https vira link', () => {
      const r = buildReport(input({ media: [post('x', '2026-11-05T15:00:00Z', { permalink: 'javascript:alert(1)' })] }));
      expect(r.melhorPost?.link).toBeNull();
    });

    it('período anterior sem nenhum dado: a contagem anterior fica em branco, não em zero', () => {
      const r = buildReport(input({ media: [post('f1', '2026-11-12T15:00:00Z')] }));
      expect(r.publicacoes?.anterior).toBeNull();
    });

    it('com a lista cheia e o início do período fora dela, avisa da contagem', () => {
      const full = [post('a', '2026-11-20T15:00:00Z'), post('b', '2026-11-21T15:00:00Z')];
      const r = buildReport(input({ media: full, mediaLimit: 2 }));
      expect(r.avisos.join(' ')).toContain('2 posts mais recentes');
      const roomy = buildReport(input({ media: full, mediaLimit: 200 }));
      expect(roomy.avisos.join(' ')).not.toContain('mais recentes');
    });
  });

  describe('melhores horários', () => {
    const audience = (online: AudienceRow['online']): AudienceRow => ({
      collectedAt: new Date('2026-12-14T10:00:00Z'),
      motivo: null,
      followersCount: 1000,
      ageGender: null,
      cities: null,
      countries: null,
      engaged: null,
      online
    });

    it('sem leitura do público, não há horários', () => {
      expect(buildReport(input({ audience: null })).melhoresHorarios).toBeNull();
      expect(buildReport(input({ audience: audience(null) })).melhoresHorarios).toBeNull();
      expect(buildReport(input({ audience: audience([]) })).melhoresHorarios).toBeNull();
    });

    it('usa a leitura de seguidores online mais recente', () => {
      // 2026-12-10 é quinta-feira
      const r = buildReport(input({ audience: audience([{ day: '2026-12-10', hours: { '18': 30, '19': 80, '20': 90, '21': 40, '9': 5 } }]) }));
      expect(r.melhoresHorarios).toEqual({ faixa: '19h às 21h', mediaOnline: 85, pico: 'quinta entre 18h e 21h', lidoEm: '2026-12-14T10:00:00.000Z' });
    });
  });

  it('dias provisórios entram na contagem, e o aviso de uma métrica recusada vem do motivo da linha', () => {
    const rows = [day('2026-11-29', { reach: 1, provisional: true, motivo: 'Sem dado de visitas ao perfil: a Meta recusou o pedido.' }), day('2026-11-30', { reach: 1, provisional: true })];
    const r = buildReport(input({ rows }));
    expect(r.diasProvisorios).toBe(2);
    expect(r.avisos).toContain('Sem dado de visitas ao perfil: a Meta recusou o pedido.');
  });

  it('o relatório é JSON puro: não leva datas nem funções soltas, só o que a tela precisa', () => {
    const r = buildReport(input({ rows: rowsFor('2026-11-01', '2026-11-30', () => ({ reach: 1 })) }));
    expect(JSON.parse(JSON.stringify(r))).toEqual(r);
  });
});

describe('endereços e dia de hoje', () => {
  it('monta os parâmetros e a página do relatório', () => {
    expect(reportQuery('campanha', '2026-12-01', '2026-12-10')).toBe('tipo=campanha&inicio=2026-12-01&fim=2026-12-10');
    expect(reportPagePath('mensal', '2026-11-01', '2026-11-30')).toBe('/relatorios/mensal?inicio=2026-11-01&fim=2026-11-30');
  });

  it('hoje é o dia de São Paulo, não o de UTC', () => {
    expect(saoPauloDayOf(new Date('2026-12-16T02:59:00Z'))).toBe('2026-12-15');
    expect(saoPauloDayOf(new Date('2026-12-16T03:00:00Z'))).toBe('2026-12-16');
  });
});

describe('percentChange', () => {
  it('calcula a variação e nunca divide por zero', () => {
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(50, 100)).toBe(-50);
    expect(percentChange(10, 0)).toBeNull();
    expect(percentChange(null, 10)).toBeNull();
    expect(percentChange(10, null)).toBeNull();
    expect(percentChange(0, 10)).toBe(-100);
  });
});

describe('CSV', () => {
  const full = (): Report =>
    buildReport(
      input({
        rows: [
          ...rowsFor('2026-10-02', '2026-10-31', () => ({ reach: 100, totalInteractions: 10 })),
          ...rowsFor('2026-11-01', '2026-11-29', () => ({ reach: 125, totalInteractions: 11, newFollowers: 1 })),
          day('2026-11-30', { reach: null })
        ],
        media: [post('p1', '2026-11-05T15:00:00Z', { reach: 400, legenda: 'Promoção "relâmpago"; só hoje' })]
      })
    );

  it('começa com o BOM do UTF-8, separa por ponto e vírgula e termina a linha com CRLF', () => {
    const csv = reportToCsv(full());
    expect(csv.startsWith(CSV_BOM)).toBe(true);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain('Relatório;Relatório mensal: Novembro de 2026\r\n');
    expect(csv).toContain('Indicador;Período;Período anterior;Variação (%)\r\n');
    expect(csv.endsWith('\r\n')).toBe(true);
    expect(csv).not.toMatch(/[^\r]\n/);
  });

  it('números saem como número (sem "mil" nem milhar) e o dia sem dado sai vazio', () => {
    const csv = reportToCsv(full());
    expect(csv).toContain('Alcance total;3625;3000;25\r\n');
    expect(csv).toContain('Interações;319;300;10\r\n');
    expect(csv).toContain('2026-11-29;125;11;1\r\n');
    // 30/11 existe, mas sem alcance: vazio e não 0
    expect(csv).toContain('2026-11-30;;;\r\n');
    expect(csv).not.toContain('2026-11-30;0');
  });

  it('o melhor post vai com aspas dobradas e o ponto e vírgula do texto protegido', () => {
    const csv = reportToCsv(full());
    expect(csv).toContain('"Promoção ""relâmpago""; só hoje";05/11/2026;12h;Feed;400;10;https://www.instagram.com/p/p1/');
  });

  it('um relatório sem dados sai com células vazias e a marca "sim"', () => {
    const csv = reportToCsv(buildReport(input()));
    expect(csv).toContain('Sem dados neste período;sim\r\n');
    expect(csv).toContain('Alcance total;;;\r\n');
    expect(csv).toContain('Publicações;;;\r\n');
    expect(csv).toContain('Melhor post;Título;');
  });

  describe('csvCell', () => {
    it('trata nulo, número e texto', () => {
      expect(csvCell(null)).toBe('');
      expect(csvCell(12)).toBe('12');
      expect(csvCell(0)).toBe('0');
      expect(csvCell(12.5)).toBe('12,5');
      expect(csvCell(Number.NaN)).toBe('');
      expect(csvCell('simples')).toBe('simples');
      expect(csvCell('com;ponto')).toBe('"com;ponto"');
      expect(csvCell('com "aspas"')).toBe('"com ""aspas"""');
      expect(csvCell('duas\nlinhas')).toBe('"duas\nlinhas"');
      expect(csvCell('vírgula, ok')).toBe('vírgula, ok');
    });

    it('texto que começa como fórmula ganha apóstrofo', () => {
      expect(csvCell('=SOMA(A1:A2)')).toBe("'=SOMA(A1:A2)");
      expect(csvCell('+55 11 99999')).toBe("'+55 11 99999");
      expect(csvCell('-cmd')).toBe("'-cmd");
      expect(csvCell('@usuario')).toBe("'@usuario");
      // Um número negativo de verdade continua número
      expect(csvCell(-20)).toBe('-20');
    });
  });

  it('nomeia o arquivo pelo tipo e pelo período', () => {
    expect(reportFileName('mensal', period('2026-11-01', '2026-11-30'))).toBe('relatorio-mensal-2026-11-01-a-2026-11-30.csv');
  });
});

describe('INV-2: nada de token no relatório', () => {
  it('o relatório e o CSV não têm campo nem texto de token', () => {
    const r = buildReport(input({ rows: rowsFor('2026-11-01', '2026-11-30', () => ({ reach: 1 })), media: [post('a', '2026-11-05T15:00:00Z')] }));
    expect(Object.keys(r).join(' ')).not.toMatch(/token/i);
    expect(JSON.stringify(r)).not.toMatch(/token|EAA/i);
    expect(reportToCsv(r)).not.toMatch(/token|EAA/i);
  });
});
