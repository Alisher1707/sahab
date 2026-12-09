import { cn } from '@/utils/cn';

/** Prod doska uslubi (board_style standart: chevron sarlavha, outline ustun, to'rtburchak burchak) */

const ARROW = 11;

/** "#rrggbb" + alfa ("8C") → "#rrggbb8C"; boshqa format bo'lsa — undefined */
export const alpha = (color, hex) =>
  /^#[0-9a-f]{6}$/i.test(color ?? '') ? `${color}${hex}` : undefined;

/** Chevron (o'q) shaklidagi sarlavha: birinchisida chap kesik yo'q, oxirgisida o'q yo'q */
export function chevronClip(isFirst, isLast) {
  const right = isLast
    ? '100% 0, 100% 100%'
    : `calc(100% - ${ARROW}px) 0, 100% 50%, calc(100% - ${ARROW}px) 100%`;
  const left = isFirst ? '0 100%' : `0 100%, ${ARROW}px 50%`;
  return `polygon(0 0, ${right}, ${left})`;
}

/** Ustun sarlavhasi uslubi (prod `Us`, header = "chevron") */
export const stageHeaderStyle = (color, isFirst, isLast) => ({
  clipPath: chevronClip(isFirst, isLast),
  backgroundColor: alpha(color, '38'),
  width: isLast ? undefined : 'calc(100% + 8px)',
});

/** Ustun tanasi (prod `Ws`, column = "outline", column_border = "73") */
export const stageBodyStyle = (color) => ({
  border: `1px solid ${alpha(color, '73') ?? 'var(--sh-line)'}`,
});

/** Kartochka qobig'i (prod `Jq`, card = "elevated", corner = "square") */
export const cardClass = ({ selected = false, dragging = false, overlay = false } = {}) =>
  cn(
    'group relative flex flex-col gap-1.5 overflow-hidden py-2 ps-3 pe-2.5 select-none',
    'border border-transparent bg-[var(--sh-base-bg)] shadow-[0_1px_8px_rgba(0,0,0,0.09)]',
    'transition-[box-shadow,border-color,transform,opacity] duration-150',
    'hover:-translate-y-px hover:shadow-[0_2px_10px_rgba(0,0,0,0.07)]',
    overlay ? 'rotate-[0.6deg] cursor-grabbing shadow-lg' : 'cursor-grab',
    dragging && 'opacity-30',
    selected && '!border-line-brand bg-selection',
  );
