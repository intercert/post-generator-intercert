import Link from 'next/link';
import { formatKindOfSize, type Brand } from '@/lib/brand';
import type { Network, PostFormat } from '@/lib/formats';
import type { RemoteStatus } from '@/lib/remote-store';
import { shortFormatLabel } from '@/lib/caption-view';
import Segmented from './Segmented';
import { CP_NOTE } from '@/styles/criar-post';

/** O formato da rede escolhida, com o aviso de que a marca ainda não tem padrão de story. */
export default function FormatPicker({
  network,
  selected,
  brand,
  brandStatus,
  brandConfigured,
  onFormat
}: {
  network: Network;
  selected: PostFormat;
  brand: Brand;
  brandStatus: RemoteStatus;
  brandConfigured: boolean;
  onFormat: (id: string) => void;
}) {
  return (
    <>
      <Segmented
        legend="Formato"
        name="formato"
        value={selected.id}
        options={network.formats.map((f) => ({ value: f.id, label: shortFormatLabel(f.label) }))}
        onChange={onFormat}
      />
      {brandStatus === 'ready' && brandConfigured && formatKindOfSize(selected.width, selected.height) === 'story' && brand.layoutsStory.length === 0 && (
        <p className={CP_NOTE} role="note">
          <strong>A marca ainda não tem padrão de story.</strong> Este story usa os layouts do feed. Em{' '}
          <Link href="/marca">Identidade</Link>, use “Analisar novos posts” e envie alguns stories.
        </p>
      )}
    </>
  );
}
