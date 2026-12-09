import { z } from 'zod';

import { parseIsoDate, toIsoDate } from '@/utils/date';
import { isPhoneComplete, isPhoneEmpty } from '@/utils/phone';

/** Xabarlar — prod tarjima kalitlari ("ns:kalit"), ekranda t() orqali chiqadi. */
const optionalPhone = z
  .string()
  .optional()
  .refine((v) => !v || isPhoneEmpty(v) || isPhoneComplete(v), 'common:phoneValidation.incomplete');

export const addStudentSchema = z.object({
  photo: z.string().nullable(),
  fullName: z.string().trim().min(1, 'common:required'),
  phone: z
    .string()
    .refine((v) => !isPhoneEmpty(v), 'common:phoneValidation.required')
    .refine((v) => isPhoneEmpty(v) || isPhoneComplete(v), 'common:phoneValidation.incomplete'),
  gender: z.enum(['male', 'female'], { message: 'common:gender.required' }),
  joinedDate: z.date({ message: 'common:required' }),
  extras: z.object({
    birthDate: z.date().nullable().optional(),
    extraContactName: z.string().optional(),
    extraContactPhone: optionalPhone,
    telegram: z.string().optional(),
    address: z.string().optional(),
    education: z.string().optional(),
    passport: z.string().optional(),
    mapPoint: z.object({ lat: z.number(), lng: z.number() }).nullable().optional(),
  }),
  tags: z.array(z.string()),
  groups: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      days: z.array(z.number()),
      customDays: z.array(z.number()),
      enrolledDate: z
        .date({ message: 'student:addToGroup.enrolledDateRequired' })
        .nullable()
        .refine((v) => v !== null, 'student:addToGroup.enrolledDateRequired'),
    }),
  ),
  password: z.string().optional(),
});

/** Qo'shimcha maydonlar (prod tartibida) */
export const OPTIONAL_FIELDS = [
  'birthDate',
  'parentPhone',
  'telegram',
  'address',
  'educationalInstitution',
  'passportSeries',
  'mapPoint',
];

export const defaultValues = (today) => ({
  photo: null,
  fullName: '',
  phone: '',
  gender: undefined,
  joinedDate: today,
  extras: {
    birthDate: null,
    extraContactName: '',
    extraContactPhone: '',
    telegram: '',
    address: '',
    education: '',
    passport: '',
    mapPoint: null,
  },
  tags: [],
  groups: [],
  password: '',
});

/** Forma qiymatlarini API ko'rinishiga keltiradi (snake_case, prod maydon nomlari). */
export function toPayload(values) {
  const iso = (date) => (date ? toIsoDate(date) : null);
  const { extras } = values;
  return {
    full_name: values.fullName.trim(),
    phone: values.phone,
    gender: values.gender,
    joined_date: iso(values.joinedDate),
    birth_date: iso(extras.birthDate),
    extra_contact_name: extras.extraContactName || null,
    extra_contact_phone: extras.extraContactPhone || null,
    telegram_username: extras.telegram || null,
    address: extras.address || null,
    education: extras.education || null,
    passport_number: extras.passport || null,
    location: extras.mapPoint,
    tags: values.tags,
    groups: values.groups.map((g) => ({
      group: g.id,
      enrolled_date: iso(g.enrolledDate),
      custom_days: g.customDays,
    })),
    password: values.password || null,
    photo: values.photo || null,
  };
}

const contact = (student, type) =>
  student.contacts?.find((c) => c.contact_type === type)?.contact_value ?? '';

/** Mavjud talaba → forma qiymatlari (tahrirlash oynasi) */
export function fromStudent(student) {
  return {
    photo: student.photo ?? null,
    fullName: student.full_name ?? '',
    phone: student.phone_number ?? '',
    gender: student.gender ?? undefined,
    joinedDate: parseIsoDate(student.joined_date || student.created_at),
    extras: {
      birthDate: parseIsoDate(student.birth_date),
      extraContactName: contact(student, 'extra_contact_name'),
      extraContactPhone: contact(student, 'parent_phone_number'),
      telegram: contact(student, 'telegram_username'),
      address: contact(student, 'address'),
      education: contact(student, 'education'),
      passport: contact(student, 'passport_number'),
      mapPoint: student.location ?? null,
    },
    tags: (student.tags ?? []).map((tag) => tag.id),
    groups: [],
    password: '',
  };
}

/** Tahrirlashda ochiq turadigan qo'shimcha maydonlar (qiymati borlari) */
export function filledExtras(values) {
  const { extras } = values;
  return [
    extras.birthDate && 'birthDate',
    (extras.extraContactPhone || extras.extraContactName) && 'parentPhone',
    extras.telegram && 'telegram',
    extras.address && 'address',
    extras.education && 'educationalInstitution',
    extras.passport && 'passportSeries',
    extras.mapPoint && 'mapPoint',
  ].filter(Boolean);
}
