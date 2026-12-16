import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Cópias de trabalho do Claude Code (worktrees) têm o próprio .next e o próprio código.
    ".claude/**",
    // Worker do pdf.js copiado no postinstall (scripts/copy-pdf-worker.mjs); não é código do projeto.
    "public/pdf.worker.min.mjs",
  ]),
]);

export default eslintConfig;
