import Box from '../Box';
import { COLORS, PLACES, iso, points } from '../../office';
import type { DeskArtProps } from './types';

export default function DeskArt({ desk, selected, onOpen }: DeskArtProps) {
  const [sx, sy] = PLACES[desk.id];
  const diff = (sx - 800) / 0.866;
  const sum = (sy - 170) * 2;
  const x = (sum + diff) / 2 - 55;
  const y = (sum - diff) / 2 - 55;
  const on = desk.estado !== 'parado';
  const color = on ? COLORS[desk.id] : '#9aa0b5';
  const [gx, gy] = iso(x + 55, y + 55);
  const [lx, ly] = iso(x + 55, y + 55, 150);
  const width = Math.max(desk.nome.length * 11, desk.frase.length * 8.8) + 46;
  const leg: [string, string, string] = ['#555555', '#333333', '#444444'];
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={`${desk.nome}: ${desk.frase}. Ver detalhes`}
      className="group cursor-pointer outline-none"
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
        }
      }}
    >
      {on && <ellipse cx={gx} cy={gy} rx={120} ry={68} fill={color} opacity={0.28} className="animate-pulse motion-reduce:animate-none" />}
      <Box at={[x, y, 36]} size={[110, 60, 10]} colors={['#c98f5a', '#8d5c35', '#a8713f']} />
      <Box at={[x + 6, y + 6, 0]} size={[10, 10, 36]} colors={leg} />
      <Box at={[x + 94, y + 44, 0]} size={[10, 10, 36]} colors={leg} />
      <Box at={[x + 30, y + 8, 46]} size={[50, 8, 36]} colors={['#222222', '#111111', '#1a1a1a']} />
      <polygon points={points([iso(x + 34, y + 16.5, 78), iso(x + 76, y + 16.5, 78), iso(x + 76, y + 16.5, 52), iso(x + 34, y + 16.5, 52)])} fill={on ? color : '#3a3a4a'} />
      <Box at={[x + 38, y + 78, 0]} size={[36, 32, 26]} colors={['#4a4368', '#2f2a46', '#3b3557']} />
      <Box at={[x + 42, y + 82, 26]} size={[28, 24, 40]} colors={[color, color, color]} />
      <Box at={[x + 46, y + 84, 66]} size={[20, 20, 20]} colors={['#f0c7a0', '#d8a57c', '#e6b68f']} />
      <Box at={[x + 46, y + 84, 86]} size={[20, 20, 6]} colors={['#3a2a22', '#2b1f19', '#33251e']} />
      <rect x={lx - width / 2} y={ly - 46} width={width} height={58} rx={12} fill="#141127" stroke={color} strokeWidth={selected ? 4 : 2} className="group-hover:stroke-[4] group-focus-visible:stroke-[5]" />
      <circle cx={lx - width / 2 + 18} cy={ly - 27} r={6} fill={on ? color : '#555555'} />
      <text x={lx - width / 2 + 32} y={ly - 21} fontSize={19} fontWeight={700} fill="#ffffff">
        {desk.nome}
      </text>
      <text x={lx - width / 2 + 32} y={ly + 1} fontSize={16} fill="#c3bfd6">
        {desk.frase}
      </text>
    </g>
  );
}
