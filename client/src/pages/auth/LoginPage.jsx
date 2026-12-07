import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import { AuthHeading } from '@/components/auth/AuthHeading';
import { OrganizationBadge } from '@/components/auth/OrganizationBadge';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { PhoneInput } from '@/components/ui/PhoneInput';
import { toast } from '@/components/ui/toast';
import { ROUTES } from '@/config/routes';
import { getErrorMessage } from '@/services/api';
import { authService } from '@/services/auth.service';

import { loginSchema } from './schemas';

export default function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { phone: '', password: '' },
  });

  const login = useMutation({
    mutationFn: authService.login,
    // Prod kabi: natija o'ng pastdagi toast'da; xato matni serverdan (bo'lmasa umumiy)
    onSuccess: () => {
      toast.success(t('login.successToast'));
      navigate(ROUTES.home, { replace: true });
    },
    onError: (error) => toast.error(getErrorMessage(error, t('login.errorToast'))),
  });

  const onSubmit = handleSubmit((values) => login.mutate(values));

  return (
    <>
      <OrganizationBadge />

      <AuthHeading title={t('login.title')} subtitle={t('login.subtitle')} />

      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
        <FormField
          label={t('login.phone')}
          htmlFor="login-phone"
          error={errors.phone && t(errors.phone.message)}
        >
          <Controller
            name="phone"
            control={control}
            render={({ field }) => (
              <PhoneInput
                id="login-phone"
                name={field.name}
                ref={field.ref}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                invalid={Boolean(errors.phone)}
              />
            )}
          />
        </FormField>

        <FormField
          label={t('login.password')}
          htmlFor="login-password"
          error={errors.password && t(errors.password.message)}
        >
          <PasswordInput
            id="login-password"
            invalid={Boolean(errors.password)}
            showLabel={t('login.showPassword')}
            hideLabel={t('login.hidePassword')}
            {...register('password')}
          />
        </FormField>

        <div className="flex items-center justify-end">
          <Link
            to={ROUTES.auth.resetOtp}
            className="text-[13px] leading-[18px] font-medium text-text-brand hover:text-text-brand-heavy"
          >
            {t('login.forgotPassword')}
          </Link>
        </div>

        <Button
          type="submit"
          variant="action"
          size="xl"
          fullWidth
          loading={login.isPending}
          className="mt-1"
        >
          {t('login.submit')}
        </Button>
      </form>

      <span className="text-center text-[13px] leading-[18px] text-hint">{t('login.help')}</span>
    </>
  );
}
