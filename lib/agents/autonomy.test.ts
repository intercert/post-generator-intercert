import { describe, expect, it } from 'vitest';
import { needsApproval, parseAutonomy } from './autonomy';
import { TASK_KINDS } from './task-types';

describe('needsApproval', () => {
  it('post e pauta sempre esperam o dono, em qualquer nível', () => {
    for (const level of ['sempre_pedir', 'pedir_so_o_importante', null, undefined] as const) {
      expect(needsApproval(level, 'post')).toBe(true);
      expect(needsApproval(level, 'pauta')).toBe(true);
      expect(needsApproval(level, 'arte')).toBe(true);
      expect(needsApproval(level, 'publicacao')).toBe(true);
    }
  });

  it('conferência interna só se aprova sozinha no nível "só o importante"', () => {
    expect(needsApproval('sempre_pedir', 'revisao')).toBe(true);
    expect(needsApproval(undefined, 'plano')).toBe(true);
    expect(needsApproval('pedir_so_o_importante', 'revisao')).toBe(false);
    expect(needsApproval('pedir_so_o_importante', 'plano')).toBe(false);
  });

  it('análise só informa e nunca espera o dono', () => {
    expect(needsApproval('sempre_pedir', 'analise')).toBe(false);
    expect(needsApproval(undefined, 'analise')).toBe(false);
  });

  it('todo tipo de tarefa tem resposta', () => {
    for (const kind of TASK_KINDS) expect(typeof needsApproval('pedir_so_o_importante', kind)).toBe('boolean');
  });
});

describe('parseAutonomy', () => {
  it('valor desconhecido cai no mais cauteloso', () => {
    expect(parseAutonomy('qualquer coisa')).toBe('sempre_pedir');
    expect(parseAutonomy('pedir_so_o_importante')).toBe('pedir_so_o_importante');
  });
});
