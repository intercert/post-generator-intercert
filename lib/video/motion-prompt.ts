// O "prompt para gerar o motion": montado pelo app a partir das cenas já conferidas (não vem da IA), para o dono colar
// numa IA que programa (Claude Code, Antigravity) e receber o vídeo feito com Remotion (React) e renderizado em MP4.
import { DEFAULT_BRAND, type Brand } from '@/lib/brand';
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
  const empresa = [
    brand.segmento && `O que faz: ${brand.segmento}.`,
    brand.tomDeVoz && `Tom de voz: ${brand.tomDeVoz}.`,
    brand.instagram !== DEFAULT_BRAND.instagram && brand.instagram && `Perfil: ${brand.instagram} (assinatura discreta no topo).`,
    brand.site !== DEFAULT_BRAND.site && brand.site && `Site: ${brand.site}.`
  ]
    .filter(Boolean)
    .join(' ');
  return `Crie um vídeo com Remotion (React + TypeScript) e renderize em MP4 (H.264). Monte um projeto Remotion novo: uma cena por componente React (Scene1, Scene2…), ligadas por uma composição principal com <Sequence> nos tempos abaixo.

${overlay}

FORMATO: proporção ${script.proporcao} (${RESOLUTIONS[script.proporcao]}), 30 fps, duração total de ${script.duracao} segundos (${script.duracao * 30} quadros). Entregue o arquivo .mp4 final e o caminho do projeto.
MARCA: ${brand.nome}.${empresa ? ` ${empresa}` : ''}
Cores: principal ${brand.corPrimaria}, destaque ${brand.corDestaque}, fundo ${brand.corFundo}, texto ${brand.corTexto}.
TÍTULO DO VÍDEO: ${script.titulo}${script.estilo ? `\nESTILO: ${VIDEO_STYLES[script.estilo].nome}: ${VIDEO_STYLES[script.estilo].visual}.` : ''}

DIREÇÃO DE ARTE (é o que separa um vídeo vivo de um slide; não entregue sem isso):
- Um cenário contínuo, com câmera virtual que aproxima, afasta e desliza. Nunca uma sequência de telas paradas.
- Para 3D (boneco, maquete, isométrico), use @remotion/three com formas low-poly, sombra suave e profundidade; para 2D, SVG com contorno grosso. Personagens piscam, respiram, gesticulam, andam e mudam de expressão.
- Tudo entra e sai com spring(): escala, quique e atraso entre os elementos. Nada aparece seco nem fica imóvel por mais de 1 segundo.
- Legenda palavra por palavra, sincronizada com a narração, no terço inferior, com a palavra falada em cor de destaque.
- Título do gancho grande no topo, em duas cores; barra de progresso fina; partículas, brilho e piso em grade para dar profundidade.
- Som: efeito em cada entrada (pop, swoosh, clique, notificação) e trilha baixa sob a voz.
- Antes do render final, extraia alguns quadros, confira se há texto cortado, sobreposto ou tela vazia e corrija.

CENAS (respeite os tempos):

${scenes}

CHAMADA FINAL: ${script.chamadaFinal}

COMO TRABALHAR (vale para Antigravity, Claude Code ou outra IA que programa):
- Instale o que faltar, renderize você mesmo e só termine com o .mp4 gerado. Se você não puder rodar comandos, me entregue todos os arquivos do projeto e os comandos para renderizar, um por linha.
- Narração: use o gerador de voz que você tiver, em português do Brasil. Se não tiver nenhum, me pergunte antes de usar um serviço pago; enquanto isso, mantenha a legenda no tempo das falas para eu gravar a voz por cima.
- Para os sons, crie os efeitos por código ou use arquivos livres de direitos.

REGRAS:
- Se eu anexar a logo, prints ou um vídeo de referência, use a logo no fim, recrie as telas fielmente e siga o ritmo da referência.
- Use exatamente os textos acima, em português do Brasil com acentos. Gere a narração em voz de português do Brasil e mixe os sons indicados, se houver.
- Se a cena mostrar telas de um sistema, recrie-as em React com dados fictícios, nunca dados reais de pessoas.
- Não invente preço, desconto, prazo, link nem outros dados. O que estiver entre colchetes é um dado que falta: me pergunte antes ou deixe o marcador bem visível.
- Textos grandes, legíveis no celular e dentro de uma margem de segurança.
- Fontes e imagens locais, sem depender de endereços externos na hora do render.
- Ao terminar, me diga como abrir o Remotion Studio para eu ajustar e como renderizar de novo.`;
}
