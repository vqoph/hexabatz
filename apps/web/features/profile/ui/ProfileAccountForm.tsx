import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff } from 'lucide-react';
import clsx from 'clsx';
import { useTranslations } from '@/i18n/hooks';
import { Button } from '@/components/ui/Button';
import { FormField, Input } from '@/components/ui/FormField';
import { useUpdateProfileMutation } from '@/store/store';
import type { RootState } from '@/store/store';

function getInitials(name?: string | null, email?: string | null): string {
  const source = name?.trim() || email?.trim() || '?';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function ProfileAccountForm() {
  const t = useTranslations();
  const { user } = useSelector((state: RootState) => state.user);
  const [updateProfile, { isLoading: isUpdating, error: updateError }] = useUpdateProfileMutation();
  const [showPassword, setShowPassword] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  const profileSchema = z.object({
    name: z.string().optional(),
    email: z.string().email(t('validation.emailInvalid')),
    password: z.string().min(8, t('validation.passwordMinLength')).optional().or(z.literal('')),
  });

  type ProfileFormData = z.infer<typeof profileSchema>;

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      email: user?.email || '',
      name: user?.name || '',
      password: '',
    },
  });

  useEffect(() => {
    if (user) {
      reset({
        email: user.email,
        name: user.name || '',
        password: '',
      });
    }
  }, [user, reset]);

  if (!user) return null;

  const displayName = user.name?.trim() || user.email;

  const onSubmit = async (data: ProfileFormData) => {
    setSuccessMessage('');

    try {
      const updateData: {
        email?: string;
        name?: string;
        password?: string;
      } = {};

      if (data.email !== user.email) {
        updateData.email = data.email;
      }
      if (data.name !== (user.name || '')) {
        updateData.name = data.name;
      }
      if (data.password) {
        updateData.password = data.password;
      }

      if (Object.keys(updateData).length === 0) {
        setSuccessMessage(t('profile.noChanges'));
        return;
      }

      await updateProfile(updateData).unwrap();
      setSuccessMessage(t('profile.successMessage'));
      reset({ ...data, password: '' });
    } catch (err) {
      console.error('Profile update failed:', err);
    }
  };

  return (
    <div className="space-y-10" data-testid="profile-account-page">
      <section className="flex items-center gap-4">
        <div
          aria-hidden
          className={clsx([
            'flex h-16 w-16 shrink-0 items-center justify-center',
            'rounded-full bg-indigo-600 text-xl font-semibold text-white',
            'dark:bg-indigo-500',
          ])}
        >
          {getInitials(user.name, user.email)}
        </div>
        <div className="min-w-0">
          <h2
            suppressHydrationWarning
            className="truncate text-xl font-semibold text-gray-900 dark:text-white"
          >
            {displayName}
          </h2>
          {user.name?.trim() ? (
            <p
              suppressHydrationWarning
              className="mt-0.5 truncate text-sm text-gray-500 dark:text-gray-400"
            >
              {user.email}
            </p>
          ) : null}
        </div>
      </section>

      <section>
        <div className="mb-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            {t('profile.profileInfo')}
          </h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {t('profile.updateAccountInfo')}
          </p>
        </div>

        <form className="max-w-xl space-y-6" onSubmit={handleSubmit(onSubmit)}>
          <FormField label={t('auth.name')} error={errors.name?.message}>
            <Input
              id="name"
              type="text"
              autoComplete="name"
              error={Boolean(errors.name)}
              placeholder={t('auth.namePlaceholder')}
              className="bg-white text-gray-900 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100 dark:hover:border-gray-500 dark:focus:ring-offset-gray-800"
              {...register('name')}
            />
          </FormField>

          <FormField label={t('auth.email')} error={errors.email?.message}>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              error={Boolean(errors.email)}
              placeholder={t('auth.emailPlaceholder')}
              className="bg-white text-gray-900 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100 dark:hover:border-gray-500 dark:focus:ring-offset-gray-800"
              {...register('email')}
            />
          </FormField>

          <FormField label={t('profile.newPasswordLabel')} error={errors.password?.message}>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                error={Boolean(errors.password)}
                placeholder="••••••••"
                className="bg-white pr-10 text-gray-900 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100 dark:hover:border-gray-500 dark:focus:ring-offset-gray-800"
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? t('profile.hidePassword') : t('profile.showPassword')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
            <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
              {t('auth.passwordMinLength')}
            </p>
          </FormField>

          {successMessage ? (
            <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-600 dark:border-green-800 dark:bg-green-950/40 dark:text-green-400">
              {successMessage}
            </div>
          ) : null}

          {updateError ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600 dark:border-red-800 dark:bg-red-950/40 dark:text-red-400">
              {'data' in updateError
                ? (updateError.data as { message?: string })?.message || t('profile.updateFailed')
                : t('errors.generic')}
            </div>
          ) : null}

          <div className="flex justify-end">
            <Button type="submit" disabled={isUpdating}>
              {isUpdating ? t('profile.updating') : t('profile.saveChanges')}
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
