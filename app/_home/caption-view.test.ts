import { describe, expect, it } from 'vitest';
import { captionCounter, shortFormatLabel, splitHashtags, suggestedTimeText, weekdayName, writtenWithLine } from './caption-view';

describe('captionCounter', () => {
  it('mostra o limite com ponto de milhar', () => {
    expect(captionCounter(186, 2200)).toEqual({ text: '186 de 2.200 caracteres', over: false });
  });

  it('aceita exatamente o limite', () => {
    expect(captionCounter(2200, 2200).over).toBe(false);
  });

  it('avisa quando passa do limite', () => {
    expect(captionCounter(2201, 2200)).toEqual({ text: '2.201 de 2.200 caracteres, acima do limite', over: true });
  });

  it('sem limite mostra só a contagem', () => {
    expect(captionCounter(1500, undefined)).toEqual({ text: '1.500 caracteres', over: false });
  });
});

describe('splitHashtags', () => {
  it('separa o texto das hashtags e juntar devolve a legenda', () => {
    const caption = 'Renove seu e-CNPJ hoje.\n\n#certificadodigital #ecnpj #natal2026';
    const parts = splitHashtags(caption);
    expect(parts.filter((p) => p.hashtag).map((p) => p.text)).toEqual(['#certificadodigital', '#ecnpj', '#natal2026']);
    expect(parts.map((p) => p.text).join('')).toBe(caption);
  });

  it('reconhece hashtags com acento e no meio do texto', () => {
    const parts = splitHashtags('Vem aí #promoção de #Ação');
    expect(parts.filter((p) => p.hashtag).map((p) => p.text)).toEqual(['#promoção', '#Ação']);
  });

  it('não trata cerquilha solta nem a de dentro de uma palavra como hashtag', () => {
    expect(splitHashtags('Item # 3 e cor#fff').some((p) => p.hashtag)).toBe(false);
  });

  it('legenda vazia não tem pedaços', () => {
    expect(splitHashtags('')).toEqual([]);
  });
});

describe('shortFormatLabel', () => {
  it('tira o "Feed" do início', () => {
    expect(shortFormatLabel('Feed quadrado')).toBe('Quadrado');
    expect(shortFormatLabel('Feed retrato')).toBe('Retrato');
  });

  it('mantém os outros nomes', () => {
    expect(shortFormatLabel('Story')).toBe('Story');
    expect(shortFormatLabel('Mensagem ou grupo')).toBe('Mensagem ou grupo');
  });
});

describe('writtenWithLine', () => {
  it('junta a IA e o tom da marca', () => {
    expect(writtenWithLine('Claude', 'Direto e próximo')).toBe('Escrita com Claude · Direto e próximo');
  });

  it('sem tom mostra só a IA', () => {
    expect(writtenWithLine('OpenAI', null)).toBe('Escrita com OpenAI');
    expect(writtenWithLine('OpenAI', '  ')).toBe('Escrita com OpenAI');
  });

  it('sem IA conhecida (post antigo) não inventa nome', () => {
    expect(writtenWithLine('', 'Direto')).toBe('Legenda escrita pela IA · Direto');
  });
});

describe('melhor horário sugerido', () => {
  it('dá nome completo aos dias úteis', () => {
    expect(weekdayName('quinta')).toBe('quinta-feira');
    expect(weekdayName('Qui')).toBe('quinta-feira');
    expect(weekdayName('Sáb')).toBe('sábado');
    expect(weekdayName('domingo')).toBe('domingo');
  });

  it('escreve a hora única e a faixa', () => {
    expect(suggestedTimeText('Qui', '19h')).toBe('quinta-feira às 19h');
    expect(suggestedTimeText('quinta', '18h', '21h')).toBe('quinta-feira, das 18h às 21h');
  });
});
