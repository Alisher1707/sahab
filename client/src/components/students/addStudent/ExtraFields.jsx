import { CreditCard, GraduationCap, Info, MapPin, Plus, Send, UserPen } from 'lucide-react';
import { useState } from 'react';
import { Controller } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { DatePicker } from '@/components/ui/DatePicker';
import { PhoneInput } from '@/components/ui/PhoneInput';
import { Popover } from '@/components/ui/Popover';
import { TextInput } from '@/components/ui/TextInput';

import { Field, FormCard } from './FormCard';
import { MapPointField } from './MapPointField';
import { OPTIONAL_FIELDS } from './schema';

const ICON = { size: 16, 'aria-hidden': true };

/** Qo'shimcha maydon menyusidagi ikonkalar (prod tartibida) */
const OPTIONAL_FIELD_ICONS = {
  birthDate: <Info {...ICON} />,
  parentPhone: <UserPen {...ICON} />,
  telegram: <Send {...ICON} />,
  address: <Info {...ICON} />,
  educationalInstitution: <GraduationCap {...ICON} />,
  passportSeries: <CreditCard {...ICON} />,
  mapPoint: <MapPin {...ICON} />,
};

/** "Maydon qo'shish" tugmasi va ochiladigan ro'yxat (hali qo'shilmagan maydonlar). */
export function AddFieldMenu({ visible, onAdd, className }) {
  const { t } = useTranslation('student');
  const [open, setOpen] = useState(false);
  const remaining = OPTIONAL_FIELDS.filter((key) => !visible.includes(key));
  if (!remaining.length) return null;

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      placement="bottom-start"
      className="max-w-[200px] rounded-xl p-0.5"
      wrapperClassName={className}
      trigger={
        <Button
          size="l"
          fullWidth
          startIcon={<Plus size={16} aria-hidden="true" />}
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
        >
          {t('modify.form.addField')}
        </Button>
      }
    >
      {remaining.map((key) => (
        <Button
          key={key}
          variant="flat"
          size="l"
          fullWidth
          startIcon={OPTIONAL_FIELD_ICONS[key]}
          className="justify-start text-primary"
          onClick={() => {
            onAdd(key);
            setOpen(false);
          }}
        >
          {t(`modify.optionalFields.${key}`)}
        </Button>
      ))}
    </Popover>
  );
}

/** "Qo'shimcha ma'lumotlar" kartasi: tanlangan qo'shimcha maydonlar, har biri "x" bilan olib tashlanadi. */
export function ExtraFieldsCard({ visible, onRemove, control, register, errors }) {
  const { t } = useTranslation(['student', 'common']);
  if (!visible.length) return null;

  const removeProps = (key) => ({ onRemove: () => onRemove(key), removeLabel: t('common:close') });
  const fields = {
    birthDate: (
      <Field label={t('modify.optionalFields.birthDate')} {...removeProps('birthDate')}>
        <Controller
          name="extras.birthDate"
          control={control}
          render={({ field }) => (
            <DatePicker
              value={field.value}
              onChange={field.onChange}
              className="max-w-[230px]"
              ariaLabel={t('modify.optionalFields.birthDate')}
            />
          )}
        />
      </Field>
    ),
    parentPhone: (
      <Field
        label={t('modify.optionalFields.parentPhone')}
        error={errors?.extraContactPhone && t(errors.extraContactPhone.message)}
        {...removeProps('parentPhone')}
      >
        <div className="flex flex-col gap-1.5">
          <TextInput
            size="l"
            placeholder={t('modify.optionalFields.extraContactName')}
            {...register('extras.extraContactName')}
          />
          <Controller
            name="extras.extraContactPhone"
            control={control}
            render={({ field }) => (
              <PhoneInput
                size="l"
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                invalid={Boolean(errors?.extraContactPhone)}
              />
            )}
          />
        </div>
      </Field>
    ),
    telegram: (
      <Field
        label={t('modify.optionalFields.telegram')}
        htmlFor="student-telegram"
        {...removeProps('telegram')}
      >
        <TextInput
          id="student-telegram"
          size="l"
          startIcon={<Send size={16} />}
          {...register('extras.telegram')}
        />
      </Field>
    ),
    address: (
      <Field
        label={t('modify.optionalFields.address')}
        htmlFor="student-address"
        {...removeProps('address')}
      >
        <textarea
          id="student-address"
          rows={2}
          {...register('extras.address')}
          className="block min-h-[52px] w-full resize-y rounded-xl border border-ctl-line bg-ctl px-3 py-[7px] text-[13px] leading-[18px] text-primary transition-colors outline-none hover:border-line-hover focus:border-line-active"
        />
      </Field>
    ),
    educationalInstitution: (
      <Field
        label={t('modify.optionalFields.educationalInstitution')}
        htmlFor="student-education"
        {...removeProps('educationalInstitution')}
      >
        <TextInput
          id="student-education"
          size="l"
          startIcon={<GraduationCap size={16} />}
          {...register('extras.education')}
        />
      </Field>
    ),
    passportSeries: (
      <Field
        label={t('modify.optionalFields.passportSeries')}
        htmlFor="student-passport"
        {...removeProps('passportSeries')}
      >
        <TextInput
          id="student-passport"
          size="l"
          startIcon={<CreditCard size={16} />}
          {...register('extras.passport')}
        />
      </Field>
    ),
    mapPoint: (
      <Field label={t('modify.optionalFields.mapPoint')} {...removeProps('mapPoint')}>
        <Controller
          name="extras.mapPoint"
          control={control}
          render={({ field }) => <MapPointField value={field.value} onChange={field.onChange} />}
        />
      </Field>
    ),
  };

  return (
    <FormCard
      icon={<Info size={16} aria-hidden="true" />}
      iconClass="text-text-brand"
      title={t('modify.form.additionalInfo')}
    >
      {OPTIONAL_FIELDS.filter((key) => visible.includes(key)).map((key) => (
        <div key={key}>{fields[key]}</div>
      ))}
    </FormCard>
  );
}
