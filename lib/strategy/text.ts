// Ajudas de texto do Criador de estratégia comercial. Sem Prisma, Next nem rede.

export const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Corta em `max` caracteres com reticências (o resultado cabe em `max`). */
export const clip = (s: string, max: number) => {
  const t = oneLine(s);
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
};

/** Tamanhos máximos que o contrato não fixa (os demais campos usam `STRATEGY_LIMITS.texto`). */
export const TITLE_MAX = 200;
export const NAME_MAX = 60;
