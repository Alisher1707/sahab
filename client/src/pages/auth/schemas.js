import { z } from 'zod';

import { isPhoneComplete, isPhoneEmpty } from '@/utils/phone';

/** Xabarlar — i18n kalitlari, ekranda t() orqali tarjima qilinadi. */
const phoneField = z
  .string()
  .refine((value) => !isPhoneEmpty(value), 'validation.phoneRequired')
  .refine((value) => isPhoneEmpty(value) || isPhoneComplete(value), 'validation.phoneInvalid');

export const loginSchema = z.object({
  phone: phoneField,
  password: z.string().min(1, 'validation.passwordRequired'),
});

export const resetOtpSchema = z.object({
  phone: phoneField,
});
