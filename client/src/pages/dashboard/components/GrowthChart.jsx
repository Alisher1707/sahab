import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { monthShortName } from '@/utils/date';
import { formatNumber } from '@/utils/number';

const WIDTH = 360;
const HEIGHT = 106;
const PAD_X = 16;
const GRID_Y = [12, 42, 72];
const BASELINE = 84;
const TOP = 12;

/**
 * Oylar bo'yicha faol talabalar soni (prod'dagi SVG bilan bir xil o'lcham va uslub).
 * `months`: [{ year, month, count }]
 */
export function GrowthChart({ months }) {
  const { i18n } = useTranslation();
  const gradientId = useId();
  const [hovered, setHovered] = useState(null);

  if (!months?.length) return null;

  const max = Math.max(...months.map((m) => m.count));
  const min = Math.min(...months.map((m) => m.count));
  const span = max - min;
  const stepX = (WIDTH - PAD_X * 2) / Math.max(months.length - 1, 1);

  // Hamma qiymat bir xil bo'lsa — o'rtadagi chiziqda (prod: y=42)
  const yOf = (count) =>
    span === 0 ? GRID_Y[1] : BASELINE - ((count - min) / span) * (BASELINE - TOP);

  const points = months.map((m, i) => ({ ...m, x: PAD_X + i * stepX, y: yOf(m.count) }));
  const line = points.map((p) => `${p.x},${p.y}`).join(' ');
  const area = `${points[0].x},${BASELINE} ${line} ${points.at(-1).x},${BASELINE}`;

  return (
    <svg
      width={WIDTH}
      height={HEIGHT}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="block max-w-full overflow-visible"
      role="img"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--sh-brand)" stopOpacity="0.2" />
          <stop offset="100%" stopColor="var(--sh-brand)" stopOpacity="0.04" />
        </linearGradient>
      </defs>

      {GRID_Y.map((y) => (
        <line key={y} x1="0" x2={WIDTH} y1={y} y2={y} stroke="var(--sh-line)" strokeWidth="1" />
      ))}

      <polygon points={area} fill={`url(#${gradientId})`} />
      <polyline
        points={line}
        fill="none"
        stroke="var(--sh-brand)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />

      {points.map((p, i) => (
        <g key={`${p.year}-${p.month}`}>
          <circle
            cx={p.x}
            cy={p.y}
            r={hovered === i ? 5 : 4}
            fill="var(--sh-canvas)"
            stroke="var(--sh-brand)"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
          <text x={p.x} y="100" textAnchor="middle" fontSize="11" fill="var(--sh-text-secondary)">
            {monthShortName(p.month, i18n.resolvedLanguage)}
          </text>
          {hovered === i && (
            <text
              x={p.x}
              y={p.y - 10}
              textAnchor="middle"
              fontSize="11"
              fontWeight="600"
              fill="var(--sh-text-primary)"
            >
              {formatNumber(p.count)}
            </text>
          )}
          <rect
            x={p.x - stepX / 2}
            y="0"
            width={stepX}
            height={HEIGHT}
            fill="transparent"
            onPointerEnter={() => setHovered(i)}
            onPointerLeave={() => setHovered(null)}
          />
        </g>
      ))}
    </svg>
  );
}
