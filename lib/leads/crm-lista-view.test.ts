import { describe, expect, it } from 'vitest';
import { ageLabel, filterCrm, formatDateTime, formatPhone, initials, isWon, mailHref, newestFirst, noteLines, paginate, splitInterests, summarizeCrm, telHref, whatsappHref } from './crm-lista-view';

const now = new Date(2026, 11, 29, 9, 0);

describe('leads do CRM na tela', () => {
  it('monta o link do WhatsApp só com número brasileiro completo', () => {
    expect(whatsappHref('85999999999')).toBe('https://wa.me/5585999999999');
    expect(whatsappHref('+55 85 99999-9999')).toBe('https://wa.me/5585999999999');
    expect(telHref('85 3000-0000')).toBe('tel:+558530000000');
    expect(whatsappHref('9999-9999')).toBeNull();
    expect(whatsappHref(undefined)).toBeNull();
  });

  it('formata o telefone só quando vem em dígitos puros', () => {
    expect(formatPhone('85999999999')).toBe('(85) 99999-9999');
    expect(formatPhone('8533333333')).toBe('(85) 3333-3333');
    expect(formatPhone('5585999999999')).toBe('(85) 99999-9999');
    expect(formatPhone('+1 202 555 0100')).toBe('+1 202 555 0100');
    expect(formatPhone(undefined)).toBeUndefined();
  });

  it('não monta e-mail com endereço torto ou com parâmetros', () => {
    expect(mailHref('a@example.com')).toBe('mailto:a@example.com');
    expect(mailHref('a@example.com?bcc=x@example.com')).toBeNull();
    expect(mailHref('sem-arroba')).toBeNull();
  });

  it('escreve data, idade, iniciais e situação', () => {
    expect(formatDateTime('2026-12-28 10:05:00')).toBe('28/12/2026 às 10:05');
    expect(formatDateTime('2026-12-28')).toBe('28/12/2026');
    expect(ageLabel('2026-12-29 08:00:00', now)).toBe('hoje');
    expect(ageLabel('2026-12-28', now)).toBe('ontem');
    expect(ageLabel('2026-12-20', now)).toBe('há 9 dias');
    expect(ageLabel(undefined, now)).toBeNull();
    expect(initials('maria da silva')).toBe('MS');
    expect(initials('')).toBe('?');
    expect(isWon({ idleads: '1', lead_ganho: '1' })).toBe(true);
    expect(isWon({ idleads: '1', lead_ganho: '0' })).toBe(false);
  });

  it('busca sem ligar para acento e máscara de telefone, e filtra pela situação', () => {
    const leads = [
      { idleads: '1', nome: 'João Exemplo', telefone: '85999999999', lead_ganho: '1' },
      { idleads: '2', nome: 'Maria', email: 'maria@example.com', nome_usuario: 'Atendente B', interesses: 'Emissor de notas', lead_ganho: '0' }
    ];
    const ids = (query: string, situation: 'todos' | 'ganhos' | 'nao-ganhos' = 'todos') => filterCrm(leads, query, situation).map((l) => l.idleads);
    expect(ids('joao')).toEqual(['1']);
    expect(ids('(85) 99999')).toEqual(['1']);
    expect(ids('EXAMPLE.com')).toEqual(['2']);
    expect(ids('atendente b')).toEqual(['2']);
    expect(ids('notas')).toEqual(['2']);
    expect(ids('  ')).toEqual(['1', '2']);
    expect(ids('', 'ganhos')).toEqual(['1']);
    expect(ids('', 'nao-ganhos')).toEqual(['2']);
    expect(ids('joao', 'nao-ganhos')).toEqual([]);
    expect(ids('zzz')).toEqual([]);
  });

  it('pagina sem passar do começo nem do fim, e separa os interesses', () => {
    const items = Array.from({ length: 45 }, (_, i) => i + 1);
    expect(paginate(items, 1)).toMatchObject({ page: 1, pages: 3, first: 1, last: 20 });
    expect(paginate(items, 3)).toMatchObject({ page: 3, first: 41, last: 45, items: [41, 42, 43, 44, 45] });
    expect(paginate(items, 99).page).toBe(3);
    expect(paginate(items, 0).page).toBe(1);
    expect(paginate([], 1)).toEqual({ items: [], page: 1, pages: 1, first: 0, last: 0 });
    expect(splitInterests('NF-e/NFC-e, Certificado A1; ')).toEqual(['NF-e/NFC-e', 'Certificado A1']);
    expect(splitInterests(undefined)).toEqual([]);
  });

  it('lê as anotações em HTML como campos, sem deixar marcação na tela', () => {
    expect(noteLines('<ul><li><b>CNPJ:</b> 00.000.000/0001-00</li><li><strong>Cidade</strong>: Exemplo &amp; Cia</li><li>Sem rótulo</li><li><b>Natureza:</b></li></ul>')).toEqual([
      { label: 'CNPJ', value: '00.000.000/0001-00' },
      { label: 'Cidade', value: 'Exemplo & Cia' },
      { value: 'Sem rótulo' },
      { value: 'Natureza' }
    ]);
    expect(noteLines('<p>Primeira</p><p>Segunda<br>linha <script>x</script></p>')).toEqual([{ value: 'Primeira' }, { value: 'Segunda' }, { value: 'linha <script>x</script>' }]);
    expect(noteLines('Ligou.\nVolta <cedo>')).toEqual([{ value: 'Ligou.\nVolta <cedo>' }]);
    expect(noteLines(undefined)).toEqual([]);
  });

  it('ordena do mais novo para o mais antigo e resume', () => {
    const leads = [
      { idleads: '1', created_at: '2026-12-01', lead_ganho: '1' },
      { idleads: '2', created_at: '2026-12-28', lead_ganho: '0' },
      { idleads: '3' }
    ];
    expect(newestFirst(leads).map((l) => l.idleads)).toEqual(['2', '1', '3']);
    expect(summarizeCrm(leads, now)).toEqual({ total: 3, ganhos: 1, naoGanhos: 2, ultimos7Dias: 1 });
  });
});
