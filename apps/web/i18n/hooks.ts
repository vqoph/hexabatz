import { useTranslations as useNextIntlTranslations } from 'next-intl';
import { PRODUCT_NAME } from 'ts-shared';

/**
 * Hook to access translations.
 * Always injects `{productName}` from {@link PRODUCT_NAME} for brand interpolation.
 *
 * Usage: const t = useTranslations();
 * Then: t('common.loading'), t('auth.signIn'), etc.
 */
export function useTranslations() {
  const t = useNextIntlTranslations();

  const translate = ((key: string, values?: Record<string, unknown>, formats?: unknown) =>
    // Brand values are merged first so callers can still override if needed.
    t(
      key as never,
      { productName: PRODUCT_NAME, ...values } as never,
      formats as never,
    )) as typeof t;

  return Object.assign(translate, {
    rich: ((key: string, values?: Record<string, unknown>, formats?: unknown) =>
      t.rich(
        key as never,
        { productName: PRODUCT_NAME, ...values } as never,
        formats as never,
      )) as typeof t.rich,
    markup: ((key: string, values?: Record<string, unknown>, formats?: unknown) =>
      t.markup(
        key as never,
        { productName: PRODUCT_NAME, ...values } as never,
        formats as never,
      )) as typeof t.markup,
    raw: t.raw.bind(t),
    has: t.has.bind(t),
  });
}

export { useLocale } from 'next-intl';
