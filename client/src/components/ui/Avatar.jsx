import { cn } from '@/utils/cn';

const SIZES = {
  xs: 'size-5 text-[10px]',
  s: 'size-6 text-[11px]',
  m: 'size-8 text-[13px]',
  l: 'size-10 text-[15px]',
};

/** "Sharipova Kamola" → "SK" */
const initialsOf = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

/** Gravity Avatar (filled, doira): rasm bo'lmasa — bosh harflar, brand 13% fonda. */
export function Avatar({ name, src, size = 'm', className }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold text-text-brand',
        'bg-[color-mix(in_srgb,var(--sh-brand)_13%,transparent)]',
        SIZES[size],
        className,
      )}
    >
      {src ? (
        <img src={src} alt="" className="size-full object-cover" />
      ) : (
        <span aria-hidden="true">{initialsOf(name)}</span>
      )}
    </span>
  );
}
