import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // A checagem de tipos do build estourava a memória do servidor. Ela continua no `npm run typecheck` e no GitHub
  // Actions, que rodam a cada push.
  typescript: { ignoreBuildErrors: true },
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
