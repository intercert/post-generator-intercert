import { thumbnailJpeg } from '@/lib/image-tools';
import { MAX_SAMPLES_PER_KIND, SAMPLE_KINDS, SAMPLE_MAX_SIDE, type SampleInput } from '@/lib/samples';
import type { Upload } from './types';

/** Escolhe até `max` itens espalhados pela lista inteira, para a amostra não ser só os primeiros arquivos. */
function spread<T>(items: T[], max: number): T[] {
  if (items.length <= max) return items;
  return Array.from({ length: max }, (_, i) => items[Math.floor((i * items.length) / max)]);
}

/** Reduz os arquivos enviados a poucas miniaturas por tipo (feed, story, manual) para usar de referência. */
export async function buildSamples(uploads: Upload[]): Promise<SampleInput[]> {
  const samples: SampleInput[] = [];
  for (const tipo of SAMPLE_KINDS) {
    const ofKind = uploads.filter((u) => (u.origem === 'manual' ? 'manual' : u.formato) === tipo);
    for (const u of spread(ofKind, MAX_SAMPLES_PER_KIND)) {
      const thumb = await thumbnailJpeg(u.dataUrl, SAMPLE_MAX_SIDE);
      const nome = u.origem === 'manual' ? `${u.name}, ${u.caption}` : u.name;
      samples.push({ tipo, nome: nome.slice(0, 120), largura: thumb.width, altura: thumb.height, image: thumb.base64 });
    }
  }
  return samples;
}
