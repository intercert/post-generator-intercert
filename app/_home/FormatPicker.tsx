import Link from 'next/link';
import { formatKindOfSize, type Brand } from '@/lib/brand';
import { NETWORKS, type Network, type NetworkId, type PostFormat } from '@/lib/formats';
import type { RemoteStatus } from '@/lib/remote-store';
import MiniRatio from './MiniRatio';

/** Passo 2: a rede e o formato, com o aviso de que a marca ainda não tem padrão de story. */
export default function FormatPicker({
  networkId,
  network,
  selected,
  brand,
  brandStatus,
  brandConfigured,
  onNetwork,
  onFormat
}: {
  networkId: NetworkId;
  network: Network;
  selected: PostFormat;
  brand: Brand;
  brandStatus: RemoteStatus;
  brandConfigured: boolean;
  onNetwork: (id: NetworkId) => void;
  onFormat: (id: string) => void;
}) {
  return (
    <div className="block">
      <fieldset className="fs">
        <legend className="q">
          <span className="step-num" aria-hidden="true">
            2
          </span>
          Onde vai publicar?
        </legend>
        <div className="row" role="presentation">
          {NETWORKS.map((n) => (
            <label key={n.id} className="pick">
              <input
                type="radio"
                name="rede"
                value={n.id}
                checked={networkId === n.id}
                onChange={() => onNetwork(n.id)}
              />
              <span className="face face-pill">{n.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {brandStatus === 'ready' && brandConfigured && formatKindOfSize(selected.width, selected.height) === 'story' && brand.layoutsStory.length === 0 && (
        <p className="callout" role="note">
          <strong>A marca ainda não tem padrão de story.</strong> Este story usa os layouts do feed. Em{' '}
          <Link href="/marca">Identidade</Link>, use “Analisar novos posts” e envie alguns stories.
        </p>
      )}
      <fieldset className="fs fs-formats">
        <legend className="sub-q">Formato</legend>
        <div className="formats">
          {network.formats.map((f) => (
            <label key={f.id} className="pick">
              <input
                type="radio"
                name="formato"
                value={f.id}
                checked={selected.id === f.id}
                onChange={() => onFormat(f.id)}
              />
              <span className="face face-format">
                <MiniRatio format={f} />
                <span>
                  <strong>{f.label}</strong>
                  <small>
                    {f.width} × {f.height}
                  </small>
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
