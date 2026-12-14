import type { PostFormat } from '@/lib/formats';

export default function MiniRatio({ format }: { format: PostFormat }) {
  const k = 36 / Math.max(format.width, format.height);
  return (
    <span className="mini-slot" aria-hidden="true">
      <span className="mini" style={{ width: Math.round(format.width * k), height: Math.round(format.height * k) }} />
    </span>
  );
}
