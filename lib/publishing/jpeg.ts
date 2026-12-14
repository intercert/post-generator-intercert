// PNG do post para JPEG: a Meta só aceita JPEG. Só roda no servidor (usa sharp).
import sharp from 'sharp';

/** Acima disto reduz a qualidade (a Meta limita o tamanho do arquivo; o limite exato não foi verificado). */
const MAX_BYTES = 8 * 1024 * 1024;

export async function pngToJpeg(image: Uint8Array): Promise<Uint8Array> {
  const render = (quality: number) =>
    sharp(image)
      // PNG pode ter transparência; JPEG não tem, então o fundo vira branco
      .flatten({ background: '#ffffff' })
      .jpeg({ quality, chromaSubsampling: '4:4:4' })
      .toBuffer();

  let out = await render(90);
  if (out.length > MAX_BYTES) out = await render(75);
  return new Uint8Array(out);
}
