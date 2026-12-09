import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import { useLoginMutation } from '@/store/store';
import type { RootState } from '@/store/store';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import clsx from 'clsx';
import { useTranslations } from '@/i18n/hooks';
import { AuthDivider, GoogleSignInButton } from '@/components/GoogleSignInButton';
import { AuthLayout } from '@/components/Auth/AuthLayout';
import { Button } from '@/components/ui/Button';
import { FormField, Input } from '@/components/ui/FormField';

export function LoginForm() {
  const t = useTranslations();

  const loginSchema = z.object({
    email: z.string().email(t('validation.emailInvalid')),
    password: z.string().min(1, t('validation.passwordRequired')),
  });

  type LoginFormData = z.infer<typeof loginSchema>;

  const router = useRouter();
  const { user, isLoading: isUserLoading } = useSelector((state: RootState) => state.user);
  const [login, { isLoading, error }] = useLoginMutation();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  useEffect(() => {
    if (!isUserLoading && user) {
      router.replace('/documents');
    }
  }, [user, isUserLoading, router]);

  const onSubmit = async (data: LoginFormData) => {
    try {
      await login(data).unwrap();
      router.push('/documents');
    } catch (err) {
      console.error('Login failed:', err);
    }
  };

  if (isUserLoading || user) {
    return null;
  }

  return (
    <AuthLayout>
      <form className="flex w-full flex-col gap-5" onSubmit={handleSubmit(onSubmit)}>
        <FormField label={t('auth.email')} htmlFor="email" error={errors.email?.message}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            error={Boolean(errors.email)}
            placeholder={t('auth.emailPlaceholder')}
            className="h-12 shadow-none"
            {...register('email')}
          />
        </FormField>

        <FormField label={t('auth.password')} htmlFor="password" error={errors.password?.message}>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            error={Boolean(errors.password)}
            placeholder={t('auth.passwordPlaceholder')}
            className="h-12 shadow-none"
            {...register('password')}
          />
        </FormField>

        {error && (
          <div
            className={clsx([
              'rounded-lg border border-danger/30 bg-danger/10 p-3',
              'text-sm text-danger',
            ])}
          >
            {'data' in error
              ? (error.data as { message?: string })?.message || t('auth.invalidCredentials')
              : t('auth.errorOccurred')}
          </div>
        )}

        <Button
          type="submit"
          disabled={isLoading}
          className="h-12 w-full shadow-none hover:scale-100"
        >
          {isLoading ? (
            <>
              <svg
                className="mr-3 -ml-1 size-5 animate-spin text-text-on-accent"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
              {t('auth.signingIn')}
            </>
          ) : (
            t('auth.signIn')
          )}
        </Button>

        <AuthDivider />
        <GoogleSignInButton />

        <p className="text-center text-[13px] text-text-secondary">{t('auth.inviteOnlySignUp')}</p>
      </form>
    </AuthLayout>
  );
}
