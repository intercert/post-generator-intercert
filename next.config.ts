import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // A checagem de tipos do build estourava a memória do servidor. Ela continua no `npm run typecheck` e no GitHub
  // Actions, que rodam a cada push.
  typescript: { ignoreBuildErrors: true },
  // O build era encerrado pelo servidor (Killed) por falta de RAM. Medido: estes dois ajustes baixam o pico de 4,5 GB
  // para 2,3 GB. O cache do build não serve aqui (cada deploy clona a pasta do zero) e menos processos ocupam menos memória.
  experimental: { turbopackFileSystemCacheForBuild: false, cpus: 2 },
  cacheComponents: true,
  partialPrefetching: true,
  // O ícone do Next fica à direita para não cobrir o botão Sair da barra lateral.
  devIndicators: { position: "bottom-right" },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
