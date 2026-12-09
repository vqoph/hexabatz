import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { NextIntlClientProvider } from 'next-intl';
import type { RootState } from '@/store/store';

interface I18nProviderProps {
  children: React.ReactNode;
}

export function I18nProvider({ children }: I18nProviderProps) {
  const locale = useSelector((state: RootState) => state.locale.current);
  const [messages, setMessages] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    // Load messages for the current locale
    import(`@/i18n/locales/${locale}.json`).then((m) => setMessages(m.default));
  }, [locale]);

  // Don't render children until messages are loaded
  if (!messages) {
    return null;
  }

  return (
    <NextIntlClientProvider messages={messages} locale={locale}>
      {children}
    </NextIntlClientProvider>
  );
}
