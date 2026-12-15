import { describe, expect, it } from 'vitest';
import { checkJobSecret } from '@/lib/jobs-auth';

const req = (authorization?: string) => new Request('http://localhost/api/jobs/x', { method: 'POST', headers: authorization ? { authorization } : {} });
const ENV = { JOBS_SECRET: 'segredo-de-teste-123' };

describe('segredo dos jobs (E02-REQ-14)', () => {
  it('aceita o segredo certo no cabeçalho Bearer', () => {
    expect(checkJobSecret(req('Bearer segredo-de-teste-123'), ENV)).toBe('ok');
    expect(checkJobSecret(req('bearer   segredo-de-teste-123 '), ENV)).toBe('ok');
  });

  it('recusa sem cabeçalho, vazio, errado, parecido e sem o prefixo Bearer', () => {
    for (const header of [undefined, 'Bearer ', 'Bearer errado', 'Bearer segredo-de-teste-12', 'Bearer segredo-de-teste-1234', 'segredo-de-teste-123', 'Basic segredo-de-teste-123']) {
      expect(checkJobSecret(req(header), ENV), String(header)).toBe('recusado');
    }
  });

  it('sem JOBS_SECRET no ambiente nada passa, nem um cabeçalho vazio', () => {
    expect(checkJobSecret(req('Bearer qualquer'), {})).toBe('sem-segredo-configurado');
    expect(checkJobSecret(req('Bearer '), { JOBS_SECRET: '  ' })).toBe('sem-segredo-configurado');
  });
});
