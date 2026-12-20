import { iso, points } from '../../office';
import type { BoxProps } from './types';

/** Um bloco em perspectiva isométrica: topo e as duas faces visíveis. */
export default function Box({ at: [x, y, z], size: [w, d, h], colors: [top, left, right] }: BoxProps) {
  return (
    <>
      <polygon points={points([iso(x, y, z + h), iso(x + w, y, z + h), iso(x + w, y + d, z + h), iso(x, y + d, z + h)])} fill={top} />
      <polygon points={points([iso(x, y + d, z + h), iso(x + w, y + d, z + h), iso(x + w, y + d, z), iso(x, y + d, z)])} fill={left} />
      <polygon points={points([iso(x + w, y, z + h), iso(x + w, y + d, z + h), iso(x + w, y + d, z), iso(x + w, y, z)])} fill={right} />
    </>
  );
}
