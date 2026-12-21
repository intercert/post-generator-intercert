// Contrato do Roteiro de vídeo (rota /roteiros). O dono escreve em uma frase o que quer ("vídeo motion de 30s chamando
// para renovar o certificado com desconto") e a IA devolve um roteiro cena a cena. Sem Prisma, Next nem rede aqui: o
// navegador também usa.
//
// Regras: só o ROTEIRO é escrito (nenhum vídeo é gravado nem publicado) e dado que o dono não informou não é inventado
// (preço, desconto, prazo, link): vira marcador como [link] e aviso.
//
// Rotas (protegidas pelo login, tudo por workspaceId):
//   GET    /api/roteiros            → { roteiros: VideoListItem[] }
//   POST   /api/roteiros VideoBrief → { roteiro: VideoView }   (keep-alive, IA)
//   GET    /api/roteiros/[id]       → { roteiro: VideoView }
//   DELETE /api/roteiros/[id]       → { ok: true }

import type { VideoStyle } from './styles';

export const VIDEO_FORMATS = ['motion', 'reels', 'tela'] as const;
export type VideoFormat = (typeof VIDEO_FORMATS)[number];
export const VIDEO_FORMAT_LABELS: Record<VideoFormat, string> = { motion: 'Motion', reels: 'Reels com pessoa falando', tela: 'Tela gravada' };

export const VIDEO_DURATIONS = [15, 30, 60] as const;
export type VideoDuration = (typeof VIDEO_DURATIONS)[number];

export const VIDEO_RATIOS = ['9:16', '1:1', '16:9'] as const;
export type VideoRatio = (typeof VIDEO_RATIOS)[number];

/** O pedido do dono. Só a frase é obrigatória; o que faltar a IA decide. */
export interface VideoBrief {
  pedido: string;
  formato?: VideoFormat;
  duracao?: VideoDuration;
  proporcao?: VideoRatio;
  /** Sem ele, a IA indica o melhor para a necessidade. */
  estilo?: VideoStyle;
}

export const VIDEO_LIMITS = { pedido: 600, cenasMin: 2, cenasMax: 12, itens: 6, hashtags: 10, textoTela: 120, curto: 300, cena: 500, legenda: 1500 } as const;

export interface VideoScene {
  /** Segundos desde o começo do vídeo. */
  inicio: number;
  fim: number;
  /** O que aparece na tela. */
  visual: string;
  animacao: string;
  /** Vazio quando a cena não tem texto na tela. */
  textoTela: string;
  /** Vazio quando a cena não tem narração. */
  narracao: string;
  som: string;
  /** Descrição pronta para colar num gerador de imagem ou vídeo; roteiros antigos não têm. */
  prompt?: string;
}

export interface VideoScript {
  titulo: string;
  /** Como a IA interpretou o pedido. */
  entendimento: string;
  formato: VideoFormat;
  duracao: VideoDuration;
  proporcao: VideoRatio;
  /** Roteiros antigos não têm estilo. */
  estilo?: VideoStyle;
  /** Por que este estilo atende o pedido. */
  estiloPorque?: string;
  gancho: string;
  cenas: VideoScene[];
  trilha: string;
  chamadaFinal: string;
  legenda: string;
  hashtags: string[];
  dicas: string[];
  /** Montado pelo app a partir das cenas (lib/video/motion-prompt.ts), para colar numa IA que programa e receber o vídeo em Remotion (MP4). */
  promptMotion: string;
  avisos: string[];
}

export interface VideoView extends VideoScript {
  id: string;
  briefing: VideoBrief;
  /** `ia` ou `modelo` (quando a IA falhou e entrou o roteiro padrão). */
  origem: 'ia' | 'modelo';
  createdAt: string;
}

export interface VideoListItem {
  id: string;
  titulo: string;
  duracao: VideoDuration;
  formato: VideoFormat;
  createdAt: string;
}
