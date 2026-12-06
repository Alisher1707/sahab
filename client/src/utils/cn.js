import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Tailwind klasslarini shartli birlashtiradi va to'qnashuvlarni to'g'ri hal qiladi. */
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
