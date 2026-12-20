// R-42: confere o arquivo do fluxo do GitHub Actions. Só lê o arquivo: sem rede, sem banco e sem o GitHub.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const workflow = readFileSync('.github/workflows/ci.yml', 'utf8').replace(/\r\n/g, '\n');
// Sem os comentários, para os testes olharem só o que o GitHub executa
const code = workflow
  .split('\n')
  .filter((line) => !line.trimStart().startsWith('#'))
  .join('\n');
const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { engines: { node: string }; scripts: Record<string, string> };

describe('R-42 fluxo de CI', () => {
  it('REQ-01: roda em cada envio e instala com npm ci antes dos três comandos, nesta ordem', () => {
    expect(code).toMatch(/^on:\n {2}push:\n/m);
    const runs = [...code.matchAll(/^\s+run: (.+)$/gm)].map((m) => m[1]);
    expect(runs).toEqual(['npm ci', 'npm test', 'npm run typecheck', 'npm run lint']);
  });

  it('REQ-01: os três comandos existem no package.json', () => {
    for (const name of ['test', 'typecheck', 'lint']) expect(pkg.scripts[name]).toBeTruthy();
  });

  it('o typecheck gera os tipos do Next antes do tsc (num clone limpo não existe .next/types e LayoutProps some)', () => {
    expect(pkg.scripts.typecheck).toMatch(/^next typegen && tsc --noEmit$/);
  });

  it('REQ-02: nenhum passo ignora falha', () => {
    expect(code).not.toMatch(/continue-on-error/);
    expect(code).not.toMatch(/\|\|\s*true/);
  });

  it('REQ-03: sem segredos, sem variáveis de ambiente e sem credenciais', () => {
    expect(code).not.toMatch(/secrets\./);
    expect(code).not.toMatch(/^\s*env:/m);
    expect(code).not.toMatch(/\btoken:/);
  });

  it('REQ-04: só a permissão de leitura do repositório', () => {
    const block = code.match(/^permissions:\n((?: {2}.+\n)+)/m);
    expect(block?.[1].trim().split('\n')).toEqual(['contents: read']);
  });

  it('o Node do fluxo está dentro do engines do package.json', () => {
    const major = Number(code.match(/node-version: (\d+)/)?.[1]);
    expect(pkg.engines.node).toBe('^22.13.0 || >=24');
    expect(major === 22 || major >= 24).toBe(true);
  });
});
