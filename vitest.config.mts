import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    // Mesmo atalho do tsconfig.json ("@/*" aponta para a raiz do projeto)
    alias: { '@': fileURLToPath(new URL('.', import.meta.url)) }
  },
  test: {
    environment: 'node',
    // Só funções puras de lib/: sem banco, sem rede e sem chaves de API
    include: ['lib/**/*.test.ts', 'hooks/**/*.test.ts', 'app/_home/**/*.test.ts', 'app/api/**/*.test.ts', 'proxy.test.ts']
  }
});
