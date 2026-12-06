import 'react-international-phone/style.css';

import { PhoneInput as BasePhoneInput } from 'react-international-phone';

import { cn } from '@/utils/cn';

const PREFERRED_COUNTRIES = ['uz'];

/**
 * Davlat tanlovchi telefon maydoni: bayroq + barcha davlatlar ro'yxati + avtomatik format.
 * `value` va `onChange` — E.164 formatida ("+998901234567").
 */
export function PhoneInput({
  value,
  onChange,
  onBlur,
  invalid = false,
  size = 'xl',
  id,
  name,
  className,
  ref,
}) {
  return (
    <BasePhoneInput
      ref={ref}
      defaultCountry="uz"
      preferredCountries={PREFERRED_COUNTRIES}
      value={value}
      onChange={(phone) => onChange?.(phone)}
      forceDialCode
      className={cn(
        'sh-phone',
        size === 'l' && 'sh-phone--l',
        invalid && 'sh-phone--invalid',
        className,
      )}
      inputProps={{
        id,
        name,
        onBlur,
        autoComplete: 'tel',
        'aria-invalid': invalid || undefined,
      }}
    />
  );
}
