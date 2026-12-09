import { cn } from '@/utils/cn';

import { Spinner } from './Spinner';

const VARIANTS = {
  action: cn(
    'bg-brand text-white shadow-[0_8px_20px_-10px_rgb(0_104_255/0.8)] hover:bg-brand-hover',
    'disabled:bg-disabled disabled:text-hint disabled:shadow-none',
  ),
  outlined: cn(
    'border border-ctl-line bg-ctl text-primary shadow-[var(--sh-btn-shadow)] hover:bg-ctl-hover',
    'disabled:text-hint',
  ),
  danger: 'bg-danger text-white hover:opacity-90 disabled:bg-disabled disabled:text-hint',
  flat: 'bg-transparent text-secondary hover:bg-hover hover:text-primary disabled:text-hint',
  'flat-action': 'bg-transparent text-text-brand hover:bg-selection disabled:text-hint',
  'outlined-action': 'border border-brand bg-ctl text-text-brand hover:bg-selection',
  'flat-danger': 'bg-transparent text-text-danger hover:bg-tone-danger-bg disabled:text-hint',
  'outlined-danger':
    'border border-[var(--sh-tone-danger-fg)] bg-ctl text-tone-danger-fg hover:bg-tone-danger-bg disabled:text-hint',
  'outlined-warning':
    'border border-[var(--sh-tone-warning-fg)] bg-ctl text-tone-warning-fg hover:bg-tone-warning-bg disabled:text-hint',
  /** Gravity normal: kulrang fon (masalan, filtr faol bo'lganda) */
  normal: 'bg-generic text-primary hover:bg-generic-hover disabled:text-hint',
  /** Yoqilgan holatdagi toggle tugma (masalan, yordam rejimi) */
  selected: 'bg-brand text-white hover:bg-brand-hover',
};

const SIZES = {
  /** Gravity size=xs: 20px */
  xs: 'h-5 gap-1 rounded-md px-1.5 text-[12px]',
  s: 'h-6 gap-1.5 rounded-lg px-2 text-[13px]',
  m: 'h-7 gap-2 rounded-[10px] px-3 text-[13px]',
  l: 'h-8 gap-2 rounded-xl px-4 text-[13px]',
  /** Sahifa sarlavhasidagi tugmalar (prod: 34px, radius 12) */
  head: 'h-[34px] gap-2 rounded-xl px-3 text-[13px]',
  xl: 'h-11 gap-2.5 rounded-2xl px-6 text-[15px]',
};

const ICON_SIZES = {
  xs: 'w-5 px-0',
  s: 'w-6 px-0',
  m: 'w-7 px-0',
  l: 'w-8 px-0',
  head: 'w-[34px] px-0',
  xl: 'w-11 px-0',
};

/**
 * Asosiy tugma. Variantlar prod'dagi Gravity UI tugmalariga mos:
 *  - action   — asosiy harakat (ko'k)
 *  - outlined — shaffof, chegarali (header tugmalari)
 *  - flat     — fonsiz (input ichidagi ikonka tugmalari)
 * `href` berilsa — havola (<a>) sifatida chiziladi (yangi oynada ochish, yuklab olish).
 */
export function Button({
  variant = 'outlined',
  size = 'l',
  iconOnly = false,
  fullWidth = false,
  loading = false,
  startIcon,
  disabled,
  className,
  children,
  type = 'button',
  ...props
}) {
  const Tag = props.href ? 'a' : 'button';
  return (
    <Tag
      type={Tag === 'button' ? type : undefined}
      disabled={Tag === 'button' ? disabled || loading : undefined}
      aria-busy={loading || undefined}
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center font-[550] whitespace-nowrap select-none',
        'transition-[background-color,color,border-color,box-shadow] duration-150',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
        VARIANTS[variant],
        SIZES[size],
        iconOnly && ICON_SIZES[size],
        fullWidth && 'w-full min-w-0 shrink',
        className,
      )}
      {...props}
    >
      {loading ? <Spinner /> : startIcon}
      {children}
    </Tag>
  );
}
