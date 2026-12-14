import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { pngToJpeg } from '@/lib/publishing/jpeg';

describe('PNG para JPEG (E02-REQ-02)', () => {
  it('gera um JPEG válido com as mesmas dimensões e sem transparência', async () => {
    const png = await sharp({ create: { width: 40, height: 20, channels: 4, background: { r: 255, g: 0, b: 0, alpha: 0.5 } } })
      .png()
      .toBuffer();
    const jpeg = await pngToJpeg(new Uint8Array(png));
    const info = await sharp(jpeg).metadata();
    expect(info.format).toBe('jpeg');
    expect(info.width).toBe(40);
    expect(info.height).toBe(20);
    expect(info.hasAlpha).toBe(false);
  });

  it('recusa um arquivo que não é imagem', async () => {
    await expect(pngToJpeg(new Uint8Array([1, 2, 3]))).rejects.toThrow();
  });
});
