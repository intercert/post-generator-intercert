import { formatInt } from '@/lib/format-number';

// Regras de mostrar da tela Criar post, sem React: o contador da legenda, as hashtags em destaque, os rótulos
// dos controles e o melhor horário sugerido.

/** "186 de 2.200 caracteres" (com ", acima do limite" quando passa); sem limite, só "186 caracteres". */
export function captionCounter(length: number, limit: number | undefined): { text: string; over: boolean } {
  if (limit === undefined) return { text: `${formatInt(length)} caracteres`, over: false };
  const over = length > limit;
  return { text: `${formatInt(length)} de ${formatInt(limit)} caracteres${over ? ', acima do limite' : ''}`, over };
}

export interface CaptionPart {
  text: string;
  hashtag: boolean;
}

/** Quebra a legenda em pedaços de texto e hashtags, para pintar as hashtags de outra cor. Juntar os pedaços devolve a legenda. */
export function splitHashtags(caption: string): CaptionPart[] {
  const parts: CaptionPart[] = [];
  let last = 0;
  for (const match of caption.matchAll(/(?<![\p{L}\p{N}_])#[\p{L}\p{N}_]+/gu)) {
    const start = match.index ?? 0;
    if (start > last) parts.push({ text: caption.slice(last, start), hashtag: false });
    parts.push({ text: match[0], hashtag: true });
    last = start + match[0].length;
  }
  if (last < caption.length) parts.push({ text: caption.slice(last), hashtag: false });
  return parts;
}

/** Nos controles em pílula cabe o nome curto: "Feed quadrado" vira "Quadrado". */
export function shortFormatLabel(label: string): string {
  const short = label.replace(/^Feed\s+/i, '');
  return short.charAt(0).toUpperCase() + short.slice(1);
}

/** "Escrita com Claude · tom da marca"; sem a IA conhecida ou sem tom, mostra só o que há. */
export function writtenWithLine(provider: string, tone: string | null): string {
  const who = provider.trim() ? `Escrita com ${provider.trim()}` : 'Legenda escrita pela IA';
  const how = tone?.trim();
  return how ? `${who} · ${how}` : who;
}

const WEEKDAY_FROM_ABBR: Record<string, string> = {
  seg: 'segunda',
  ter: 'terça',
  qua: 'quarta',
  qui: 'quinta',
  sex: 'sexta',
  sáb: 'sábado',
  sab: 'sábado',
  dom: 'domingo'
};

/** "quinta" vira "quinta-feira"; sábado e domingo ficam como estão. Aceita também a forma curta ("Qui"). */
export function weekdayName(day: string): string {
  const key = day.trim().toLowerCase();
  const full = WEEKDAY_FROM_ABBR[key] ?? key;
  return /^(segunda|terça|quarta|quinta|sexta)$/.test(full) ? `${full}-feira` : full;
}

/** "quinta-feira às 19h" (hora única) ou "quinta-feira, das 18h às 21h" (faixa). */
export function suggestedTimeText(day: string, from: string, to?: string): string {
  return to ? `${weekdayName(day)}, das ${from} às ${to}` : `${weekdayName(day)} às ${from}`;
}
