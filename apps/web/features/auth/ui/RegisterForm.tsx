import { useRouter, useSearchParams } from 'next/navigation';
import { useGetInvitationQuery, useRegisterMutation } from '@/store/store';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import clsx from 'clsx';
import { useTranslations } from '@/i18n/hooks';
import { AuthDivider, GoogleSignInButton } from '@/components/GoogleSignInButton';
import { AuthLayout } from '@/components/Auth/AuthLayout';
import { Button } from '@/components/ui/Button';
import { FormField, Input } from '@/components/ui/FormField';

function getErrorStatus(error: unknown): number | undefined {
  if (error && typeof error === 'object' && 'status' in error) {
    const { status } = error as { status: unknown };
    return typeof status === 'number' ? status : undefined;
  }
  return undefined;
}

export function RegisterForm() {
  const t = useTranslations();
  const router = useRouter();
  const searchParams = useSearchParams();
  const inviteToken = searchParams.get('invite')?.trim() || '';

  const {
    data: invitation,
    isLoading: isValidatingInvite,
    isError: isInviteError,
    error: inviteError,
  } = useGetInvitationQuery(inviteToken, { skip: !inviteToken });

  const [registerMutation, { isLoading, error }] = useRegisterMutation();

  const registerSchema = z.object({
    name: z.string().optional(),
    email: z.string().email(t('validation.emailInvalid')),
    password: z.string().min(8, t('validation.passwordMinLength')),
  });

  type RegisterFormData = z.infer<typeof registerSchema>;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (data: RegisterFormData) => {
    try {
      await registerMutation({
        email: data.email,
        password: data.password,
        name: data.name || undefined,
        invitationToken: inviteToken,
      }).unwrap();
      router.push('/');
    } catch (err) {
      console.error('Registration failed:', err);
    }
  };

  if (!inviteToken) {
    return (
      <AuthLayout>
        <div className="flex w-full flex-col gap-5 text-center">
          <h1 className="text-2xl font-bold text-text-primary">{t('auth.invitationRequired')}</h1>
          <p className="text-sm text-text-secondary">{t('auth.invitationRequiredDescription')}</p>
          <Button
            type="button"
            onClick={() => router.push('/')}
            className="h-12 w-full shadow-none hover:scale-100"
          >
            {t('auth.goToSignIn')}
          </Button>
        </div>
      </AuthLayout>
    );
  }

  if (isValidatingInvite) {
    return (
      <AuthLayout>
        <p className="text-center text-sm text-text-secondary">{t('auth.invitationValidating')}</p>
      </AuthLayout>
    );
  }

  if (isInviteError || !invitation) {
    const status = getErrorStatus(inviteError);
    const message = status === 410 ? t('auth.invitationExpired') : t('auth.invitationInvalid');

    return (
      <AuthLayout>
        <div className="flex w-full flex-col gap-5 text-center">
          <h1 className="text-2xl font-bold text-text-primary">{t('auth.invitationRequired')}</h1>
          <p className="text-sm text-danger">{message}</p>
          <Button
            type="button"
            onClick={() => router.push('/')}
            className="h-12 w-full shadow-none hover:scale-100"
          >
            {t('auth.goToSignIn')}
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <div className="mb-8 text-center">
        <h1 className="mb-2 text-2xl font-bold text-text-primary">{t('auth.createAccount')}</h1>
        <p className="text-sm text-text-secondary">{t('auth.invitedSignUpCta')}</p>
      </div>

      <form className="flex w-full flex-col gap-5" onSubmit={handleSubmit(onSubmit)}>
        <FormField
          label={`${t('auth.name')} (${t('common.optional')})`}
          htmlFor="name"
          error={errors.name?.message}
        >
          <Input
            id="name"
            type="text"
            autoComplete="name"
            error={Boolean(errors.name)}
            placeholder={t('auth.namePlaceholder')}
            className="h-12 shadow-none"
            {...register('name')}
          />
        </FormField>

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
            autoComplete="new-password"
            error={Boolean(errors.password)}
            placeholder={t('auth.passwordPlaceholder')}
            className="h-12 shadow-none"
            {...register('password')}
          />
          <p className="mt-2 text-xs text-text-muted">{t('auth.passwordMinLength')}</p>
        </FormField>

        {error && (
          <div
            className={clsx([
              'rounded-lg border border-danger/30 bg-danger/10 p-3',
              'text-sm text-danger',
            ])}
          >
            {'data' in error
              ? (error.data as { message?: string })?.message || t('auth.registrationFailed')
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
              {t('auth.creatingAccount')}
            </>
          ) : (
            t('auth.signUp')
          )}
        </Button>

        <AuthDivider />
        <GoogleSignInButton invite={inviteToken} />

        <p className="text-center text-[13px] text-text-secondary">
          {t('auth.alreadyHaveAccount')}{' '}
          <button
            type="button"
            onClick={() => router.push('/')}
            className={clsx([
              'font-semibold text-accent-text',
              'transition-colors duration-200',
              'hover:text-accent-hover',
              'cursor-pointer',
            ])}
          >
            {t('auth.signIn')}
          </button>
        </p>
      </form>
    </AuthLayout>
  );
}
