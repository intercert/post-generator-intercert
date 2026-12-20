import { describe, expect, it } from 'vitest';
import { deletePostWarning, pendingSchedule, regenerateWarning, removeEntryWarning } from './calendar-warnings';
import type { PublicationView } from './publishing/types';

const publication = (estado: PublicationView['estado']): PublicationView => ({
  id: 'p1',
  estado,
  motivo: null,
  mediaId: null,
  approvedAt: '2026-12-20T10:00:00.000Z',
  agendadaPara: estado === 'agendada' ? '2026-12-24T12:00:00.000Z' : null,
  publishedAt: null
});

describe('pendingSchedule', () => {
  it('reconhece a publicação agendada ou em andamento, mesmo sem a situação marcada', () => {
    expect(pendingSchedule(publication('agendada'), 'gerado')).toEqual({ quando: '2026-12-24T12:00:00.000Z' });
    expect(pendingSchedule(publication('publicando'), 'gerado')).toEqual({ quando: null });
  });

  it('ignora a marca manual quando não há publicação a caminho', () => {
    expect(pendingSchedule(null, 'agendado')).toBeNull();
    expect(pendingSchedule(publication('aprovada'), 'agendado')).toBeNull();
  });

  it('usa a situação do calendário quando a consulta falha', () => {
    expect(pendingSchedule(undefined, 'agendado')).toEqual({ quando: null });
    expect(pendingSchedule(undefined, 'gerado')).toBeNull();
  });
});

describe('avisos', () => {
  const schedule = { quando: null };

  it('falam do agendamento só quando ele existe', () => {
    expect(deletePostWarning(schedule)).toContain('cancela o agendamento');
    expect(removeEntryWarning('24/12', schedule)).toContain('cancela o agendamento');
    expect(regenerateWarning(schedule)).toContain('cancele o agendamento');
    for (const text of [deletePostWarning(null), removeEntryWarning('24/12', null), regenerateWarning(null)]) {
      expect(text).not.toContain('agendamento');
    }
  });
});
