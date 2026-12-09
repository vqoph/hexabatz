import { useTheme } from 'next-themes';
import { useState, useEffect } from 'react';
import { Monitor, Sun, Moon } from 'lucide-react';
import { useTranslations } from '@/i18n/hooks';
import clsx from 'clsx';

type ThemeValue = 'system' | 'light' | 'dark';

const THEMES: { value: ThemeValue; icon: typeof Monitor }[] = [
  { value: 'system', icon: Monitor },
  { value: 'light', icon: Sun },
  { value: 'dark', icon: Moon },
];

type ThemeSwitcherProps = {
  /** Icon-only control for the collapsed sidebar. */
  compact?: boolean;
};

export function ThemeSwitcher({ compact = false }: ThemeSwitcherProps) {
  const t = useTranslations();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    queueMicrotask(() => setMounted(true));
  }, []);

  const currentTheme = (theme ?? 'system') as ThemeValue;

  const cycleTheme = () => {
    const order: ThemeValue[] = ['system', 'light', 'dark'];
    const next = order[(order.indexOf(currentTheme) + 1) % order.length]!;
    setTheme(next);
  };

  if (!mounted) {
    return (
      <div
        className={clsx(
          compact ? 'size-8 rounded-lg' : 'h-9 w-full rounded-xl',
          'border border-gray-200 dark:border-gray-700 bg-surface',
        )}
        aria-hidden
      />
    );
  }

  if (compact) {
    const CurrentIcon = THEMES.find((item) => item.value === currentTheme)?.icon ?? Monitor;
    const isLight = currentTheme === 'light';
    const isDark = currentTheme === 'dark';

    return (
      <button
        type="button"
        onClick={cycleTheme}
        aria-label={t('theme.label')}
        title={`${t('theme.label')}: ${t(`theme.${currentTheme}`)}`}
        data-testid="theme-switcher"
        className={clsx(
          'flex size-8 items-center justify-center rounded-lg',
          'transition-colors duration-200',
          'focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70',
          isLight && 'text-amber-500',
          isDark && 'text-indigo-200',
          !isLight &&
            !isDark &&
            'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200',
        )}
      >
        <CurrentIcon className={clsx('size-4', isLight && 'fill-amber-400/40')} aria-hidden />
      </button>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label={t('theme.label')}
      data-testid="theme-switcher"
      className={clsx(
        'grid grid-cols-3 gap-0.5 rounded-xl p-0.5',
        'border border-gray-200/80 dark:border-gray-700/80',
        'bg-gray-100/70 dark:bg-gray-800/60',
      )}
    >
      {THEMES.map(({ value, icon: Icon }) => {
        const selected = currentTheme === value;
        const isLight = value === 'light';
        const isDark = value === 'dark';

        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={t(`theme.${value}`)}
            title={t(`theme.${value}`)}
            onClick={() => setTheme(value)}
            className={clsx(
              'flex items-center justify-center gap-1.5 rounded-lg px-1.5 py-1.5',
              'text-xs font-medium transition-all duration-200',
              'focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70',
              selected &&
                isLight &&
                'bg-white text-amber-600 shadow-sm dark:bg-gray-900 dark:text-amber-400',
              selected &&
                isDark &&
                'bg-white text-indigo-600 shadow-sm dark:bg-gray-900 dark:text-indigo-300',
              selected &&
                !isLight &&
                !isDark &&
                'bg-white text-gray-800 shadow-sm dark:bg-gray-900 dark:text-gray-100',
              !selected &&
                'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200',
            )}
          >
            <Icon
              className={clsx(
                'size-3.5 shrink-0',
                isLight && selected && 'fill-amber-400 text-amber-500',
                isLight && !selected && 'text-amber-400/80',
                isDark && selected && 'fill-indigo-400/30',
              )}
              aria-hidden
            />
            <span className="truncate">{t(`theme.${value}`)}</span>
          </button>
        );
      })}
    </div>
  );
}
