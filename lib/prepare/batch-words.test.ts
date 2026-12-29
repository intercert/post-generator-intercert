import { describe, expect, it } from 'vitest';
import { batchWords } from './batch-words';

const pauta = { origem: 'sugestao', tipo: 'pauta' } as const;
const plano = { origem: 'tarefa', tipo: 'publicacao' } as const;
const post = { origem: 'tarefa', tipo: 'post' } as const;

describe('batchWords', () => {
  it('pauta escolhida: o botão gera as imagens e avisa o uso da IA', () => {
    expect(batchWords([pauta, pauta])).toMatchObject({ botao: 'Gerar imagens', pergunta: 'Gerar as imagens de 2 pautas?' });
  });

  it('plano de publicação: avisa que vai agendar', () => {
    const words = batchWords([plano]);
    expect(words).toMatchObject({ botao: 'Aprovar e agendar', pergunta: 'Agendar 1 publicação no horário de cada uma?' });
    expect(words.feito).not.toContain('Nada');
  });

  it('o resto não publica nem agenda', () => {
    expect(batchWords([post]).aviso).toBe('Nada será publicado nem agendado.');
  });
});
