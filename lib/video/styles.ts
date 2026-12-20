// Os estilos de vídeo que o dono escolhe (ou deixa a IA indicar). Saíram dos exemplos que ele mandou.
// Sem rede nem tela: o navegador também usa.

export const VIDEO_STYLE_IDS = ['isometrico', 'tipografia', 'flat', 'maquete', 'vendas', 'historia', 'demo'] as const;
export type VideoStyle = (typeof VIDEO_STYLE_IDS)[number];

export interface VideoStyleInfo {
  nome: string;
  /** Em que necessidade ele funciona melhor. */
  quando: string;
  /** Como é o visual e o ritmo; vai no prompt da IA. */
  visual: string;
  /** Onde dá para produzir. */
  producao: string;
}

const CODIGO = 'Monte por código ou em editor de vídeo (use o prompt de motion abaixo): gerador de vídeo por IA erra letras.';
const GERADOR = 'Gere as cenas em um gerador de vídeo (como o Veo, no Gemini), em trechos curtos, e coloque os textos por cima no editor.';

export const VIDEO_STYLES: Record<VideoStyle, VideoStyleInfo> = {
  isometrico: {
    nome: 'Isométrico 3D',
    quando: 'mostrar uma equipe, um processo com várias etapas ou os bastidores',
    visual: 'cenário 3D em miniatura visto de cima em ângulo isométrico, blocos simples, a câmera passeia e aproxima de um ponto por cena, com um cartão de título em cada etapa',
    producao: GERADOR
  },
  tipografia: {
    nome: 'Motion com tipografia cinética',
    quando: 'chamar para uma ação, anunciar oferta ou prazo e prender a atenção rápido',
    visual: 'motion graphics em 2D: frases grandes entrando palavra por palavra, números e telas animadas, fundo escuro com uma cor de destaque, transições rápidas',
    producao: CODIGO
  },
  flat: {
    nome: 'Flat vector',
    quando: 'explicar mudança de regra, lista de novidades ou assunto técnico',
    visual: 'ícones chapados, poucas cores, fundo alternando entre escuro e a cor de destaque, itens numerados e um conceito por tela',
    producao: CODIGO
  },
  maquete: {
    nome: '3D explicativo (maquete)',
    quando: 'explicar um conceito com pessoas e lugares, como o caminho do cliente',
    visual: 'maquete 3D com uma loja e bonecos simples sobre um piso com grade, a câmera se move devagar, rótulos curtos apontando cada elemento',
    producao: GERADOR
  },
  vendas: {
    nome: 'Vídeo de vendas em motion',
    quando: 'vender um produto ou serviço com promessa, prova e chamada',
    visual: 'promessa forte na abertura, contraste entre quem age e quem adia, mockups de celular, prova real quando informada e chamada insistente no fim',
    producao: CODIGO
  },
  historia: {
    nome: 'Storytelling 3D low-poly',
    quando: 'ensinar ou alertar contando uma história com personagem',
    visual: 'história narrada com um personagem em 3D low-poly, situações do dia a dia, humor leve, uma palavra da narração por vez na tela',
    producao: GERADOR
  },
  demo: {
    nome: 'Demonstração de produto',
    quando: 'mostrar o sistema ou o site funcionando, passo a passo',
    visual: 'telas reais do produto em movimento, uma frase curta por etapa, zoom no que importa e a marca com a chamada no fim',
    producao: 'Grave a tela do seu sistema ou site e monte no editor, com os textos deste roteiro.'
  }
};

export const isVideoStyle = (v: unknown): v is VideoStyle => VIDEO_STYLE_IDS.some((id) => id === v);

/** A indicação por regras, para quando a IA não escreve o roteiro. */
export function recommendStyle(pedido: string): VideoStyle {
  const t = pedido.toLowerCase();
  if (/tela|site|sistema|aplicativo|como (pedir|fazer|emitir|usar)|passo a passo/.test(t)) return 'demo';
  if (/hist[óo]ria|alert|golpe|cuidado|erro/.test(t)) return 'historia';
  if (/mudan|regra|lei|novidade|imposto/.test(t)) return 'flat';
  if (/equipe|bastidor|processo/.test(t)) return 'isometrico';
  if (/cliente|jornada|an[úu]ncio/.test(t)) return 'maquete';
  if (/vend|curso|comprar/.test(t)) return 'vendas';
  return 'tipografia';
}
