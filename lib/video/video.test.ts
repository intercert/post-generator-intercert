import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-error';
import { DEFAULT_BRAND } from '@/lib/brand';
import { parseVideoBrief, settingsOf } from './brief';
import { scriptDeterministic } from './fallback';
import { ERROR_AI, ERROR_AI_INVALID, generateVideoScript, NOTICE_NO_AI } from './generate';
import { memoryVideoRepo, readScript } from './repo';
import { VIDEO_DURATIONS, VIDEO_FORMATS, type VideoBrief, type VideoScript } from './types';
import { validateAiScript } from './validate';
import { fileName, scriptToText } from './view';

const brand = { ...DEFAULT_BRAND, nome: 'InterCert' };
const PEDIDO: VideoBrief = { pedido: 'Vídeo motion de 30s chamando para renovar o certificado com desconto' };
const aiScript = (): VideoScript => ({ ...scriptDeterministic(PEDIDO, brand), titulo: 'Roteiro da IA' });
const changed = (change: (s: VideoScript) => void) => {
  const script = aiScript();
  change(script);
  return validateAiScript(script, PEDIDO, brand);
};

describe('pedido', () => {
  it('só a frase é obrigatória e opção vazia fica de fora', () => {
    expect(parseVideoBrief({ pedido: '  um\n vídeo ', formato: '', duracao: null })).toEqual({ pedido: 'um vídeo' });
  });

  it('recusa sem pedido, grande demais ou com opção desconhecida (400)', () => {
    for (const body of [null, {}, { pedido: 'a'.repeat(601) }, { pedido: 'a', duracao: 45 }, { pedido: 'a', formato: 'x' }, { pedido: 'a', proporcao: '4:3' }]) {
      expect(() => parseVideoBrief(body)).toThrow(ApiError);
    }
  });

  it('lê formato, duração e proporção da frase; a escolha do formulário vence', () => {
    expect(settingsOf(PEDIDO)).toEqual({ formato: 'motion', duracao: 30, proporcao: undefined });
    expect(settingsOf({ ...PEDIDO, duracao: 15, proporcao: '1:1' })).toMatchObject({ duracao: 15, proporcao: '1:1' });
  });
});

describe('roteiro de reserva', () => {
  it('passa na própria conferência em todos os formatos e durações', () => {
    for (const formato of VIDEO_FORMATS) {
      for (const duracao of VIDEO_DURATIONS) {
        for (const pedido of ['Renovar o certificado com desconto', 'Divulgar a empresa', 'Vender com 10% de desconto em https://loja.exemplo.com.br/x.']) {
          const brief: VideoBrief = { pedido, formato, duracao };
          expect(validateAiScript(scriptDeterministic(brief, brand), brief, brand), `${pedido} ${formato} ${duracao}`).not.toBeNull();
        }
      }
    }
  });

  it('não inventa: o que falta vira marcador, e o prompt de motion leva os textos e a proporção', () => {
    const script = scriptDeterministic(PEDIDO, brand);
    const text = JSON.stringify(script.cenas);
    expect(text).toContain('[link]');
    expect(text).toContain('[desconto]');
    expect(text).not.toMatch(/%|https?:|R\$/);
    expect(script.promptMotion).toContain('1080x1920');
    expect(script.promptMotion).toContain(script.cenas[0].textoTela);
  });
});

describe('validateAiScript', () => {
  it('aceita o roteiro certo, põe o # nas hashtags e ignora o prompt que veio da IA', () => {
    const script = changed((s) => {
      s.hashtags = ['certificado'];
      s.promptMotion = 'R$ 1';
    });
    expect(script?.hashtags).toEqual(['#certificado']);
    expect(script?.promptMotion).toContain('Remotion');
  });

  it('recusa dado que ninguém informou', () => {
    for (const texto of ['Só R$ 99', '50% off', 'Acesse www.golpe.com', 'Só até sexta']) {
      expect(changed((s) => (s.cenas[1].textoTela = texto)), texto).toBeNull();
    }
    const semDesconto: VideoBrief = { pedido: 'Vídeo de 30s sobre a empresa' };
    expect(validateAiScript({ ...scriptDeterministic(semDesconto, brand), gancho: 'Cupom para você' }, semDesconto, brand)).toBeNull();
  });

  it('recusa linha do tempo quebrada, duração diferente da pedida e campos fora do contrato', () => {
    expect(changed((s) => (s.cenas[1].inicio += 1))).toBeNull();
    expect(changed((s) => (s.cenas[s.cenas.length - 1].fim = 40))).toBeNull();
    expect(changed((s) => (s.cenas = s.cenas.slice(0, 1)))).toBeNull();
    expect(changed((s) => (s.duracao = 15))).toBeNull();
    expect(changed((s) => (s.formato = 'reels'))).toBeNull();
    expect(changed((s) => (s.cenas[0].visual = ''))).toBeNull();
    expect(changed((s) => (s.dicas = []))).toBeNull();
    expect(changed((s) => (s.hashtags = ['duas palavras']))).toBeNull();
    expect(validateAiScript('texto', PEDIDO, brand)).toBeNull();
  });
});

describe('generateVideoScript', () => {
  const run = (complete?: Parameters<typeof generateVideoScript>[0]['complete']) => generateVideoScript({ brief: PEDIDO, brand, complete, provider: 'gemini' });
  const answer = (text: string) => async () => ({ text, provider: 'gemini' as const, model: 'm' });

  it('usa a IA com a tarefa roteiro-video e avisa o que falta', async () => {
    const complete = vi.fn(answer(JSON.stringify(aiScript())));
    const { script, origem } = await run(complete);
    expect(origem).toBe('ia');
    expect(script.titulo).toBe('Roteiro da IA');
    expect(script.avisos.join(' ')).toContain('Qual é o link?');
    expect(complete).toHaveBeenCalledWith(expect.objectContaining({ task: 'roteiro-video', json: true }));
  });

  it('só usa o modelo sem IA; com IA, erro ou resposta inválida viram erro, sem repassar a mensagem do provedor', async () => {
    expect((await run()).script.avisos[0]).toBe(NOTICE_NO_AI);
    const failed = run(async () => {
      throw new Error('sk-segredo');
    });
    await expect(failed).rejects.toThrow(ERROR_AI);
    await expect(run(answer('nada'))).rejects.toThrow(ERROR_AI_INVALID);
  });

  it('o roteiro recusado volta para a IA com o motivo, uma vez', async () => {
    const ruim = aiScript();
    ruim.cenas[1].textoTela = 'Só R$ 99';
    const complete = vi.fn(answer(JSON.stringify(aiScript()))).mockImplementationOnce(answer(JSON.stringify(ruim)));
    expect((await run(complete)).origem).toBe('ia');
    expect(complete).toHaveBeenCalledTimes(2);
    expect(complete.mock.calls[1]).toEqual([expect.objectContaining({ user: expect.stringContaining('Só R$ 99') })]);
  });

  it('o teto de gasto (ApiError) sobe', async () => {
    await expect(
      run(async () => {
        throw new ApiError('Teto', 429);
      })
    ).rejects.toThrow('Teto');
  });
});

describe('repositório e texto', () => {
  it('lê JSON ruim sem quebrar', () => {
    expect(readScript({ cenas: [1, { inicio: 'a' }], duracao: 7 })).toMatchObject({ duracao: 30, cenas: [{ inicio: 0 }] });
  });

  it('o texto para baixar traz cenas, legenda e prompt', async () => {
    const view = await memoryVideoRepo().create('ws', { briefing: PEDIDO, script: aiScript(), origem: 'ia' });
    const text = scriptToText(view);
    expect(text).toContain('CENA 1 (0s a 3s)');
    expect(text).toContain(view.legenda);
    expect(text).toContain(view.promptMotion);
    expect(fileName('Renovação do certificado!')).toBe('roteiro-renovacao-do-certificado.txt');
  });
});

describe('estilos', () => {
  it('a escolha do dono vale e a IA não pode trocar', () => {
    const brief = { ...PEDIDO, estilo: 'historia' as const };
    const script = scriptDeterministic(brief, brand);
    expect(script.estilo).toBe('historia');
    expect(validateAiScript(script, brief, brand)).not.toBeNull();
    expect(validateAiScript({ ...script, estilo: 'demo' }, brief, brand)).toBeNull();
  });

  it('sem escolha, as regras indicam um pelo pedido e o estilo é guardado', () => {
    const script = scriptDeterministic({ pedido: 'mostrar como pedir o certificado pelo site' }, brand);
    expect(script.estilo).toBe('demo');
    expect(readScript(script)).toMatchObject({ estilo: 'demo', cenas: [{ prompt: expect.any(String) }, {}, {}, {}, {}] });
  });
});
