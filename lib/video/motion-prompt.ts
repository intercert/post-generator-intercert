// O "prompt para gerar o motion": montado pelo app a partir das cenas já conferidas (não vem da IA), para o dono colar
// no Claude e receber a animação em HTML/SVG.
import type { Brand } from '@/lib/brand';
import { VIDEO_STYLES } from '@/lib/video/styles';
import { VIDEO_FORMAT_LABELS, type VideoRatio, type VideoScript } from '@/lib/video/types';

export const RESOLUTIONS: Record<VideoRatio, string> = { '9:16': '1080x1920', '1:1': '1080x1080', '16:9': '1920x1080' };

export function buildMotionPrompt(script: Omit<VideoScript, 'promptMotion'>, brand: Brand): string {
  const overlay =
    script.formato === 'motion'
      ? 'Gere o vídeo inteiro em motion graphics.'
      : `O vídeo é do tipo "${VIDEO_FORMAT_LABELS[script.formato]}": gere apenas os textos e elementos animados que entram por cima da gravação, sobre um fundo neutro que eu possa remover.`;
  const scenes = script.cenas
    .map((c, i) => `Cena ${i + 1} (${c.inicio}s a ${c.fim}s)\n- Na tela: ${c.visual}\n- Animação: ${c.animacao}\n- Texto na tela: ${c.textoTela ? `"${c.textoTela}"` : 'nenhum'}`)
    .join('\n\n');
  return `Crie uma animação (motion graphics) em um único arquivo HTML, usando só SVG, CSS e JavaScript, sem bibliotecas, imagens ou fontes externas.

${overlay}

FORMATO: proporção ${script.proporcao} (${RESOLUTIONS[script.proporcao]}), duração total de ${script.duracao} segundos, ajustando-se ao tamanho da janela sem distorcer.
MARCA: ${brand.nome}. Cores: principal ${brand.corPrimaria}, destaque ${brand.corDestaque}, fundo ${brand.corFundo}, texto ${brand.corTexto}.
TÍTULO DO VÍDEO: ${script.titulo}${script.estilo ? `\nESTILO: ${VIDEO_STYLES[script.estilo].nome}: ${VIDEO_STYLES[script.estilo].visual}.` : ''}

CENAS (respeite os tempos):

${scenes}

CHAMADA FINAL: ${script.chamadaFinal}

REGRAS:
- Use exatamente os textos acima, em português do Brasil com acentos.
- Não invente preço, desconto, prazo, link nem outros dados. O que estiver entre colchetes é um dado que falta: me pergunte antes ou deixe o marcador bem visível.
- Textos grandes, legíveis no celular e dentro de uma margem de segurança.
- Comece sozinha e tenha um botão para reiniciar, fora da área do vídeo.`;
}
