/** Função criada pelo script do <head> (lib/theme-script.ts) e usada pelo BrandTheme. */
declare global {
  interface Window {
    __applyBrandTheme?: (brand: { corPrimaria?: string; corDestaque?: string }) => void;
  }
}

export {};
