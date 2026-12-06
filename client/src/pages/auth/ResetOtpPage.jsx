import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { ChevronLeft, Send } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { AuthHeading } from '@/components/auth/AuthHeading';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { PhoneInput } from '@/components/ui/PhoneInput';
import { env } from '@/config/env';
import { ROUTES } from '@/config/routes';
import { getErrorKey } from '@/services/api';
import { authService } from '@/services/auth.service';

import { resetOtpSchema } from './schemas';

export default function ResetOtpPage() {
  const { t } = useTranslation();

  const {
    control,
    handleSubmit,
    formState: { isValid },
  } = useForm({
    resolver: zodResolver(resetOtpSchema),
    defaultValues: { phone: '' },
    mode: 'onChange',
  });

  const requestOtp = useMutation({
    mutationFn: authService.requestResetOtp,
    onSuccess: ({ telegramUrl }) => {
      window.open(telegramUrl, '_blank', 'noopener,noreferrer');
    },
  });

  const onSubmit = handleSubmit((values) => requestOtp.mutate(values));

  return (
    <>
      <Link
        to={ROUTES.auth.login}
        className="flex items-center gap-[6px] self-start text-[13px] text-secondary transition-colors hover:text-primary"
      >
        <ChevronLeft size={16} aria-hidden="true" />
        <span>{t('resetOtp.back')}</span>
      </Link>

      <AuthHeading title={t('resetOtp.title')} subtitle={t('resetOtp.subtitle')} />

      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
        {/* Prod'dagi kabi: xato matni ko'rsatilmaydi, raqam to'liq bo'lmaguncha tugma o'chiq turadi */}
        <FormField label={t('resetOtp.phone')} htmlFor="reset-phone">
          <Controller
            name="phone"
            control={control}
            render={({ field }) => (
              <PhoneInput
                id="reset-phone"
                name={field.name}
                ref={field.ref}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
              />
            )}
          />
        </FormField>

        <Alert>
          <span className="text-[13px] leading-[18px] text-primary">
            {t('resetOtp.otherNumber')}
          </span>
          <a
            href={env.supportTelegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[13px] leading-[18px] text-text-info hover:underline"
          >
            {t('resetOtp.contactSupport')}
          </a>
        </Alert>

        {requestOtp.isError && (
          <span role="alert" className="text-center text-[13px] leading-[18px] text-danger">
            {t(getErrorKey(requestOtp.error))}
          </span>
        )}

        <Button
          type="submit"
          variant="action"
          size="xl"
          fullWidth
          disabled={!isValid}
          loading={requestOtp.isPending}
          startIcon={<Send size={16} aria-hidden="true" />}
        >
          {t('resetOtp.continueWithTelegram')}
        </Button>
      </form>
    </>
  );
}
