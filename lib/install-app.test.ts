import { describe, expect, it } from 'vitest';
import { installWay } from './install-app';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15';

describe('installWay', () => {
  const base = { installed: false, canPrompt: false, userAgent: MAC, touchPoints: 0 };

  it('usa a janela do navegador quando ele a oferece', () => {
    expect(installWay({ ...base, canPrompt: true })).toBe('pedido');
  });
  it('ensina o caminho no iPhone e no iPad', () => {
    expect(installWay({ ...base, userAgent: IPHONE, touchPoints: 5 })).toBe('ios');
    expect(installWay({ ...base, touchPoints: 5 })).toBe('ios');
  });
  it('não mostra nada já instalado ou onde não dá para instalar', () => {
    expect(installWay({ ...base, installed: true, canPrompt: true })).toBe('nada');
    expect(installWay(base)).toBe('nada');
  });
});
