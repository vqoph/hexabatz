import { useDispatch, useSelector } from 'react-redux';
import { setLocale } from '@/store/slices/locale.slice';
import type { RootState } from '@/store/store';
import { locales, type Locale } from '@/i18n/config';
import clsx from 'clsx';

export function LanguageSwitcher() {
  const dispatch = useDispatch();
  const currentLocale = useSelector((state: RootState) => state.locale.current);

  const handleLocaleChange = (locale: Locale) => {
    dispatch(setLocale(locale));
  };

  return (
    <div className="flex gap-2">
      {locales.map((locale) => (
        <button
          key={locale}
          onClick={() => handleLocaleChange(locale)}
          className={clsx([
            // Spacing
            'px-3 py-2',
            // Typography
            'text-sm font-semibold uppercase',
            // Borders
            'rounded-lg',
            // Transitions
            'transition-all duration-200',
            // Active state
            currentLocale === locale
              ? [
                  // Colors
                  'bg-indigo-600 dark:bg-indigo-500 text-white',
                  // Effects
                  'shadow-md',
                ]
              : [
                  // Colors
                  'bg-surface text-gray-700 dark:text-gray-200',
                  // Borders
                  'border border-gray-300 dark:border-gray-600',
                  // Effects
                  'shadow-sm',
                  // Interactivity
                  'hover:bg-surface-hover',
                ],
          ])}
        >
          {locale}
        </button>
      ))}
    </div>
  );
}
