'use client';

import { LanguageSwitcher } from '@/i18n/components/LanguageSwitcher';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { useTranslations } from '@/i18n/hooks';

export default function ProfilePreferencesPage() {
  const t = useTranslations();

  return (
    <div className="space-y-10" data-testid="profile-preferences-page">
      <div>
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
          {t('profile.preferencesTitle')}
        </h2>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {t('profile.preferencesSubtitle')}
        </p>
      </div>

      <section className="max-w-xl space-y-8">
        <div className="space-y-3">
          <h3 className="text-sm font-medium text-gray-900 dark:text-white">{t('theme.label')}</h3>
          <ThemeSwitcher />
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-medium text-gray-900 dark:text-white">
            {t('common.language')}
          </h3>
          <LanguageSwitcher />
        </div>
      </section>
    </div>
  );
}
