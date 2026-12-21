// O "prompt para gerar o motion": montado pelo app a partir das cenas já conferidas (não vem da IA), para o dono colar
// numa IA que programa (Claude Code, Antigravity) e receber o vídeo feito com Remotion (React) e renderizado em MP4.
import type { Brand } from '@/lib/brand';
import { VIDEO_STYLES } from '@/lib/video/styles';
import { VIDEO_FORMAT_LABELS, type VideoRatio, type VideoScript } from '@/lib/video/types';

export const RESOLUTIONS: Record<VideoRatio, string> = { '9:16': '1080x1920', '1:1': '1080x1080', '16:9': '1920x1080' };

export function buildMotionPrompt(script: Omit<VideoScript, 'promptMotion'>, brand: Brand): string {
  const overlay =
    script.formato === 'motion'
      ? 'Faça o vídeo inteiro em motion graphics.'
      : `O vídeo é do tipo "${VIDEO_FORMAT_LABELS[script.formato]}": renderize apenas os textos e elementos animados que entram por cima da gravação, sobre fundo transparente ou neutro que eu possa remover (se o MP4 não aceitar transparência, entregue também um .webm com canal alfa).`;
  const scenes = script.cenas
    .map((c, i) => `Cena ${i + 1} (${c.inicio}s a ${c.fim}s)\n- Na tela: ${c.visual}\n- Animação: ${c.animacao}\n- Texto na tela: ${c.textoTela ? `"${c.textoTela}"` : 'nenhum'}\n- Narração: ${c.narracao ? `"${c.narracao}"` : 'nenhuma'}\n- Som: ${c.som || 'nenhum'}`)
    .join('\n\n');
  return `Crie um vídeo com Remotion (React + TypeScript) e renderize em MP4 (H.264). Monte um projeto Remotion novo: uma cena por componente React (Scene1, Scene2…), ligadas por uma composição principal com <Sequence> nos tempos abaixo.

${overlay}

FORMATO: proporção ${script.proporcao} (${RESOLUTIONS[script.proporcao]}), 30 fps, duração total de ${script.duracao} segundos (${script.duracao * 30} quadros). Entregue o arquivo .mp4 final e o caminho do projeto.
MARCA: ${brand.nome}. Cores: principal ${brand.corPrimaria}, destaque ${brand.corDestaque}, fundo ${brand.corFundo}, texto ${brand.corTexto}.
TÍTULO DO VÍDEO: ${script.titulo}${script.estilo ? `\nESTILO: ${VIDEO_STYLES[script.estilo].nome}: ${VIDEO_STYLES[script.estilo].visual}.` : ''}

CENAS (respeite os tempos):

${scenes}

CHAMADA FINAL: ${script.chamadaFinal}

REGRAS:
- Use exatamente os textos acima, em português do Brasil com acentos. Gere a narração em voz de português do Brasil e mixe os sons indicados, se houver.
- Se a cena mostrar telas de um sistema, recrie-as em React com dados fictícios, nunca dados reais de pessoas.
- Não invente preço, desconto, prazo, link nem outros dados. O que estiver entre colchetes é um dado que falta: me pergunte antes ou deixe o marcador bem visível.
- Textos grandes, legíveis no celular e dentro de uma margem de segurança.
- Fontes e imagens locais, sem depender de endereços externos na hora do render.
- Ao terminar, me diga como abrir o Remotion Studio para eu ajustar e como renderizar de novo.`;
}
