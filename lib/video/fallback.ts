// O roteiro de reserva, sem IA: a mesma estrutura (gancho, explicação, chamada) repartida na duração pedida, só com o
// que o dono escreveu. O que falta vira marcador ([link], [desconto]); nada é inventado.
import type { Brand } from '@/lib/brand';
import { clip } from '@/lib/strategy/text';
import { settingsOf } from '@/lib/video/brief';
import { buildMotionPrompt } from '@/lib/video/motion-prompt';
import { recommendStyle, VIDEO_STYLES } from '@/lib/video/styles';
import { VIDEO_FORMAT_LABELS, type VideoBrief, type VideoDuration, type VideoFormat, type VideoScene, type VideoScript } from '@/lib/video/types';

type Step = Pick<VideoScene, 'visual' | 'animacao' | 'textoTela' | 'narracao' | 'som'> & { ate: number };

const VISUAL: Record<VideoFormat, (what: string) => string> = {
  motion: (what) => `Fundo nas cores da marca, com ${what}.`,
  reels: (what) => `Pessoa falando para a câmera, com ${what} por cima.`,
  tela: (what) => `Gravação da tela, com ${what} em destaque.`
};

export function scriptDeterministic(brief: VideoBrief, brand: Brand): VideoScript {
  const s = settingsOf(brief);
  const estilo = brief.estilo ?? recommendStyle(brief.pedido);
  const formato = s.formato ?? (estilo === 'demo' ? 'tela' : 'motion');
  const duracao: VideoDuration = s.duracao ?? 30;
  const proporcao = s.proporcao ?? '9:16';

  const certificado = /certificado/i.test(brief.pedido);
  const renova = /renov|venc/i.test(brief.pedido);
  const item = certificado ? 'certificado digital' : 'nossa oferta';
  const valor = brief.pedido.match(/\d+(?:[.,]\d+)?\s*%/)?.[0];
  const link = brief.pedido.match(/(?:https?:\/\/|www\.)[^\s,;)"']+/i)?.[0]?.replace(/\.+$/, '') ?? '[link]';
  const condicao = /descont|promo|cupom/i.test(brief.pedido) ? `${valor ?? '[desconto]'} de desconto` : '';

  const gancho = renova ? `Seu ${item} está perto de vencer?` : certificado ? 'Precisa de um certificado digital?' : 'Você já conhece a nossa oferta?';
  const chamada = `${renova ? 'Renove' : 'Saiba mais'} em ${link}`;
  const visual = VISUAL[formato];

  const abertura = (ate: number): Step => ({ ate, visual: visual('a pergunta em letras grandes'), animacao: 'O texto entra palavra por palavra.', textoTela: gancho, narracao: gancho, som: 'Impacto curto' });
  const solucao = (ate: number): Step => ({
    ate,
    visual: visual(renova ? 'um ícone de calendário e o selo de renovação' : 'o produto em destaque'),
    animacao: 'Os elementos deslizam de baixo para cima.',
    textoTela: renova ? 'Renove sem complicação' : 'Veja como funciona',
    narracao: renova ? `Renovar o seu ${item} é simples.` : `Conheça ${certificado ? 'o certificado digital' : 'a nossa oferta'} da ${brand.nome}.`,
    som: 'Transição suave'
  });
  const passos = (ate: number): Step => ({ ate, visual: visual('três passos numerados'), animacao: 'Um passo aparece de cada vez.', textoTela: '1. Acesse  2. Escolha  3. Confirme', narracao: 'É só acessar, escolher e confirmar.', som: 'Clique a cada passo' });
  const atendimento = (ate: number): Step => ({ ate, visual: visual('um balão de conversa'), animacao: 'O balão surge com um leve salto.', textoTela: 'Ficou com dúvida? Chame a gente', narracao: 'Se tiver dúvida, fale com o nosso atendimento.', som: 'Notificação' });
  const oferta = (ate: number): Step => ({
    ate,
    visual: visual(condicao ? 'um selo com a condição' : 'os benefícios em lista'),
    animacao: 'Aparece com zoom e pequeno salto.',
    textoTela: condicao || `${brand.nome} cuida disso com você`,
    narracao: condicao ? `E tem ${condicao}.` : `A ${brand.nome} acompanha você.`,
    som: 'Destaque'
  });
  const final = (ate: number): Step => ({ ate, visual: visual('a logo e o botão de chamada'), animacao: 'A logo entra e o botão pulsa uma vez.', textoTela: chamada.length <= 120 ? chamada : 'Acesse o link', narracao: renova ? 'Renove agora pelo link.' : 'Saiba mais pelo link.', som: 'Fechamento da trilha' });

  const steps =
    duracao === 15
      ? [abertura(3), oferta(10), final(15)]
      : duracao === 30
        ? [abertura(3), solucao(10), passos(18), oferta(24), final(30)]
        : [abertura(4), solucao(14), passos(28), atendimento(38), oferta(50), final(60)];
  let inicio = 0;
  const cenas = steps.map(({ ate, ...rest }) => {
    const cena = { inicio, fim: ate, ...rest, prompt: `${VIDEO_STYLES[estilo].visual}. Nesta cena: ${rest.visual} Sem letras na imagem.` };
    inicio = ate;
    return cena;
  });

  const script: Omit<VideoScript, 'promptMotion'> = {
    titulo: clip(renova ? `Renovação do ${item}` : `Vídeo sobre ${item}`, 200),
    entendimento: `Entendi que você quer um vídeo de ${duracao} segundos (${VIDEO_FORMAT_LABELS[formato]}, ${proporcao}) para este pedido: “${brief.pedido}”.`,
    formato,
    duracao,
    proporcao,
    estilo,
    estiloPorque: brief.estilo ? 'É o estilo que você escolheu.' : `Indicado para ${VIDEO_STYLES[estilo].quando}.`,
    gancho,
    cenas,
    trilha: 'Instrumental leve e animado, sem letra e com licença de uso.',
    chamadaFinal: chamada,
    legenda: `${gancho}\n\n${condicao ? `Aproveite: ${condicao}.\n` : ''}${chamada}`,
    hashtags: certificado ? ['#certificadodigital', ...(renova ? ['#renovacao'] : [])] : [],
    dicas: [
      formato === 'motion' ? 'Copie o prompt de motion, cole no Claude e grave a tela com a animação rodando.' : 'Grave com boa luz e áudio limpo, o celular apoiado e sem pressa.',
      'Coloque legenda: muita gente assiste sem som.',
      'Deixe os textos longe das bordas, onde os botões do aplicativo cobrem a tela.'
    ],
    avisos: ['Este é o modelo padrão: ajuste os textos à sua oferta antes de produzir.']
  };
  return { ...script, promptMotion: buildMotionPrompt(script, brand) };
}
