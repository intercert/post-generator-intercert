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

const CODIGO = 'Use o prompt de motion abaixo numa IA que programa: o vídeo sai em Remotion, com as letras certas.';

export const VIDEO_STYLES: Record<VideoStyle, VideoStyleInfo> = {
  isometrico: {
    nome: 'Isométrico 3D',
    quando: 'mostrar uma equipe, um processo com várias etapas ou os bastidores',
    visual: 'um único escritório ou cidade em miniatura 3D isométrica, de blocos, luz quente sobre fundo escuro; cada etapa acende uma mesa ou um canto, a câmera voa até ele e abre um painel flutuante com o dado daquela etapa',
    producao: CODIGO
  },
  tipografia: {
    nome: 'Motion com tipografia cinética',
    quando: 'chamar para uma ação, anunciar oferta ou prazo e prender a atenção rápido',
    visual: 'frases gigantes em duas cores entrando palavra por palavra, um objeto animado por cena (calendário virando, carimbo, calculadora, selo riscado), fundo escuro com brilho e piso em grade, cortes secos com flash e glitch',
    producao: CODIGO
  },
  flat: {
    nome: 'Flat vector',
    quando: 'explicar mudança de regra, lista de novidades ou assunto técnico',
    visual: 'cartões e blocos chapados sobre fundo escuro, poucas cores, itens numerados com contador no topo (01/03), telas de conversa e painéis preenchendo sozinhos',
    producao: CODIGO
  },
  maquete: {
    nome: '3D explicativo (maquete)',
    quando: 'explicar um conceito com pessoas e lugares, como o caminho do cliente',
    visual: 'maquete 3D de uma rua com a loja do cliente e bonecos low-poly que andam, fazem fila e reagem, piso com grade, placares e rótulos flutuantes, celular com conversa surgindo na frente, câmera sempre se movendo',
    producao: CODIGO
  },
  vendas: {
    nome: 'Vídeo de vendas em motion',
    quando: 'vender um produto ou serviço com promessa, prova e chamada',
    visual: 'promessa forte na abertura, contraste entre quem resolve e quem adia, mockups de celular com notificações e conversas, preço riscado só se informado, seta e chamada grande no fim',
    producao: CODIGO
  },
  historia: {
    nome: 'História com bonequinho (2D ou 3D)',
    quando: 'ensinar ou alertar contando uma história com personagem',
    visual: 'uma historinha em um cenário fixo com um personagem de boneco (2D de contorno grosso ou 3D low-poly) que fala com o público, muda de expressão e age; carimbos de tempo (3 DIAS DEPOIS), etiquetas de erro e humor do dia a dia',
    producao: CODIGO
  },
  demo: {
    nome: 'Demonstração de produto',
    quando: 'mostrar o sistema ou o site funcionando, passo a passo',
    visual: 'as telas do sistema ou site dentro de um notebook ou celular flutuante, zoom e cursor clicando no que importa, título curto em duas cores por etapa, fundo alternando entre escuro e a cor de destaque',
    producao: 'Anexe os prints do seu sistema ao pedir o vídeo, para as telas serem recriadas fielmente.'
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
