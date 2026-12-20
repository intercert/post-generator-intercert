// O pedido do dono, validado, e o que dá para ler da própria frase. Erros: ApiError 400 em português.
import { ApiError } from '@/lib/api-error';
import { oneLine } from '@/lib/strategy/text';
import { VIDEO_STYLE_IDS } from '@/lib/video/styles';
import { VIDEO_DURATIONS, VIDEO_FORMATS, VIDEO_LIMITS, VIDEO_RATIOS, type VideoBrief, type VideoDuration, type VideoFormat, type VideoRatio } from '@/lib/video/types';

const oneOf = <T>(list: readonly T[], value: unknown): T | undefined => list.find((x) => x === value);

export function parseVideoBrief(raw: unknown): VideoBrief {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new ApiError('Envie o pedido do roteiro.', 400);
  const r = raw as Record<string, unknown>;
  const pedido = typeof r.pedido === 'string' ? oneLine(r.pedido) : '';
  if (!pedido) throw new ApiError('Diga que vídeo você quer.', 400);
  if (pedido.length > VIDEO_LIMITS.pedido) throw new ApiError(`O pedido pode ter até ${VIDEO_LIMITS.pedido} caracteres.`, 400);

  const brief: VideoBrief = { pedido };
  const option = <T>(value: unknown, list: readonly T[], message: string): T | undefined => {
    if (value === undefined || value === null || value === '') return undefined;
    const found = oneOf(list, value);
    if (found === undefined) throw new ApiError(message, 400);
    return found;
  };
  const formato = option(r.formato, VIDEO_FORMATS, 'Formato de vídeo desconhecido.');
  const duracao = option(r.duracao, VIDEO_DURATIONS, `A duração pode ser de ${VIDEO_DURATIONS.join(', ')} segundos.`);
  const proporcao = option(r.proporcao, VIDEO_RATIOS, `A proporção pode ser ${VIDEO_RATIOS.join(', ')}.`);
  const estilo = option(r.estilo, VIDEO_STYLE_IDS, 'Estilo de vídeo desconhecido.');
  if (estilo) brief.estilo = estilo;
  if (formato) brief.formato = formato;
  if (duracao) brief.duracao = duracao;
  if (proporcao) brief.proporcao = proporcao;
  return brief;
}

export interface VideoSettings {
  formato?: VideoFormat;
  duracao?: VideoDuration;
  proporcao?: VideoRatio;
}

/** A escolha do formulário; sem ela, o que a frase diz; sem os dois, fica em aberto para a IA. */
export function settingsOf(brief: VideoBrief): VideoSettings {
  const t = brief.pedido.toLowerCase();
  const formato: VideoFormat | undefined = /tela gravada|grava(r|ção) (de |da )?tela|screencast/.test(t)
    ? 'tela'
    : /motion|anima[çd]/.test(t)
      ? 'motion'
      : /pessoa falando|falando (para|pra) (a )?c[âa]mera/.test(t)
        ? 'reels'
        : undefined;
  const seconds = t.match(/\b(\d+)\s*(?:s\b|seg)/)?.[1] ?? (/\b(1|um) minuto\b/.test(t) ? '60' : undefined);
  return {
    formato: brief.formato ?? formato,
    duracao: brief.duracao ?? oneOf(VIDEO_DURATIONS, Number(seconds)),
    proporcao: brief.proporcao ?? VIDEO_RATIOS.find((p) => t.includes(p))
  };
}
