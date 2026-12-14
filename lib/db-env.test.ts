import { describe, expect, it } from 'vitest';
import { dbUrl, readDbEnv } from '@/lib/db-env';

const BASE = { DB_HOST: 'localhost', DB_USERNAME: 'root', DB_DATABASE: 'post_generator' };

describe('T-10 variáveis do banco', () => {
  it('usa a porta 3306 e senha vazia quando elas não vêm', () => {
    expect(readDbEnv(BASE)).toEqual({
      host: 'localhost',
      port: 3306,
      user: 'root',
      password: '',
      database: 'post_generator'
    });
    expect(readDbEnv({ ...BASE, DB_PORT: '' }).port).toBe(3306);
  });

  it('tira espaços de host, usuário, banco e porta, mas preserva a senha como veio', () => {
    const db = readDbEnv({
      DB_HOST: ' db.local ',
      DB_PORT: ' 3307 ',
      DB_USERNAME: ' app ',
      DB_PASSWORD: ' p@ss ',
      DB_DATABASE: ' posts '
    });
    expect(db).toEqual({ host: 'db.local', port: 3307, user: 'app', password: ' p@ss ', database: 'posts' });
  });

  it('lista todas as variáveis que faltam, tratando valor em branco como ausente', () => {
    expect(() => readDbEnv({ DB_HOST: 'x' })).toThrow(
      'Configuração do banco incompleta: falta DB_USERNAME, DB_DATABASE no .env.local.'
    );
    expect(() => readDbEnv({ ...BASE, DB_HOST: '   ' })).toThrow(/falta DB_HOST no \.env\.local/);
  });

  it('rejeita porta que não seja um número inteiro entre 1 e 65535', () => {
    for (const porta of ['abc', '0', '70000', '33.5']) {
      expect(() => readDbEnv({ ...BASE, DB_PORT: porta }), porta).toThrow(/DB_PORT inválida/);
    }
  });

  it('dbUrl monta a URL e codifica usuário e senha', () => {
    const base = { host: 'db', port: 3306, user: 'root', password: '', database: 'post_generator' };
    expect(dbUrl(base)).toBe('mysql://root@db:3306/post_generator');
    expect(dbUrl({ ...base, password: 'p@ss:w/rd#' })).toBe('mysql://root:p%40ss%3Aw%2Frd%23@db:3306/post_generator');
    expect(dbUrl({ ...base, user: 'a b', password: 'x' })).toBe('mysql://a%20b:x@db:3306/post_generator');
  });
});
