import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { formatCompactMillions, formatNumber } from '@/utils/number';

import { FINANCE_SERIES, financeMonthLabel } from './financeSeries';

const HEIGHT = 330;
const PLOT_LEFT = 56;
const PLOT_RIGHT_PAD = 16;
const ZERO_Y = 266;
const TOP_Y = 44;
const TICKS = 4;
const LABEL_Y = 322;

/** Yuqori chegara: 2,5 mln qadamli "chiroyli" qiymat */
function niceMax(value) {
  const step = 2_500_000;
  return Math.max(step * TICKS, Math.ceil(value / (step * TICKS)) * step * TICKS);
}

/**
 * Oylar kesimidagi tushum (ko'k), xarajat (qizil) chiziqlari va ular orasidagi
 * foyda (yashil) / zarar (qizil) maydoni. Prod'dagi SVG o'lchamlari saqlangan.
 */
export function FinanceChart({ width, months, hidden, activeIndex, onHover }) {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage;
  const id = useId();

  if (!width || !months.length) return <div style={{ height: HEIGHT }} />;

  const plotRight = width - PLOT_RIGHT_PAD;
  const plotWidth = plotRight - PLOT_LEFT;
  const step = plotWidth / months.length;
  const max = niceMax(Math.max(...months.flatMap((m) => [m.income, m.expenses, m.profit])));

  const xOf = (index) => PLOT_LEFT + (index + 0.5) * step;
  const yOf = (value) => ZERO_Y - (value / max) * (ZERO_Y - TOP_Y);

  const pointsOf = (key) => months.map((m, i) => [xOf(i), yOf(m[key])]);
  const pathOf = (points) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join('');

  const income = pointsOf('income');
  const expenses = pointsOf('expenses');
  const areaPath = `${pathOf(income)}${[...expenses]
    .reverse()
    .map(([x, y]) => `L${x},${y}`)
    .join('')}Z`;
  const firstX = income[0][0];
  const lastX = income.at(-1)[0];
  const aboveExpenses = `${pathOf(expenses)}L${lastX},0L${firstX},0Z`;
  const belowExpenses = `${pathOf(expenses)}L${lastX},${HEIGHT}L${firstX},${HEIGHT}Z`;

  const handlePointerMove = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * width;
    const index = Math.min(months.length - 1, Math.max(0, Math.floor((x - PLOT_LEFT) / step)));
    onHover(index);
  };

  const active = months[activeIndex];
  const activeX = xOf(activeIndex);

  return (
    <svg
      viewBox={`0 0 ${width} ${HEIGHT}`}
      width={width}
      height={HEIGHT}
      role="img"
      className="block outline-none"
    >
      <defs>
        <clipPath id={`${id}-above`}>
          <path d={aboveExpenses} />
        </clipPath>
        <clipPath id={`${id}-below`}>
          <path d={belowExpenses} />
        </clipPath>
      </defs>

      {Array.from({ length: TICKS + 1 }, (_, i) => {
        const value = (max / TICKS) * i;
        const y = yOf(value);
        return (
          <g key={i}>
            <line
              x1={PLOT_LEFT}
              x2={plotRight}
              y1={y}
              y2={y}
              stroke="var(--sh-line)"
              strokeWidth="1"
              strokeDasharray={i ? '3 4' : undefined}
              opacity={i ? 0.7 : 1}
            />
            <text
              x="48"
              y={y + 4}
              textAnchor="end"
              fontSize="11"
              fill="var(--sh-text-hint)"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {formatCompactMillions(value, lng, t('dashboard.finance.million'))}
            </text>
          </g>
        );
      })}

      {!hidden.profit && (
        <g>
          <path d={areaPath} clipPath={`url(#${id}-above)`} fill="#22c55e" opacity="0.22" />
          <path d={areaPath} clipPath={`url(#${id}-below)`} fill="#E84949" opacity="0.18" />
        </g>
      )}

      {FINANCE_SERIES.filter((s) => s.line && !hidden[s.key]).map((series) => (
        <path
          key={series.key}
          d={pathOf(pointsOf(series.key))}
          fill="none"
          stroke={series.color}
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}

      {FINANCE_SERIES.filter((s) => s.line && !hidden[s.key]).map((series) =>
        pointsOf(series.key).map(([x, y], index) => (
          <circle
            key={`${series.key}-${index}`}
            cx={x}
            cy={y}
            r={index === activeIndex ? 5.5 : 4.5}
            fill={series.color}
            stroke="var(--sh-canvas)"
            strokeWidth="2"
            style={{ transition: 'r 0.12s ease-out' }}
          />
        )),
      )}

      {active && (
        <g>
          {[
            ['income', yOf(active.income) - 12],
            ['expenses', yOf(active.expenses) + 21],
            ['profit', yOf(active.income) + 20],
          ]
            .filter(([key]) => !hidden[key])
            .map(([key, y]) => (
              <text
                key={key}
                x={activeX + 44}
                y={y}
                textAnchor="end"
                fontSize="12"
                fontWeight="700"
                fill={FINANCE_SERIES.find((s) => s.key === key).color}
                paintOrder="stroke"
                stroke="var(--sh-canvas)"
                strokeWidth="4"
                strokeLinejoin="round"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {formatNumber(active[key])}
              </text>
            ))}
        </g>
      )}

      {months.map((m, index) => (
        <text
          key={`${m.year}-${m.month}`}
          x={xOf(index)}
          y={LABEL_Y}
          textAnchor="middle"
          fontSize="11"
          fill="var(--sh-text-secondary)"
        >
          {financeMonthLabel(m, lng)}
        </text>
      ))}

      <rect
        x={PLOT_LEFT}
        y="0"
        width={plotWidth}
        height={HEIGHT}
        fill="transparent"
        onPointerMove={handlePointerMove}
      />
    </svg>
  );
}
