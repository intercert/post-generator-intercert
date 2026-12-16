// Tema escuro ou claro. O escuro é o padrão; só a escolha pelo claro fica guardada.

export type ThemeMode = 'dark' | 'light';

export const THEME_MODE_KEY = 'post-generator:theme-mode:v1';

export function parseThemeMode(raw: unknown): ThemeMode {
  return raw === 'light' ? 'light' : 'dark';
}

export function toggledTheme(mode: ThemeMode): ThemeMode {
  return mode === 'dark' ? 'light' : 'dark';
}
