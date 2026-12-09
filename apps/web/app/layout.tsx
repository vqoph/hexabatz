import type { ReactNode } from 'react';
import { resolveAppVersion } from '@/lib/app-version';
import { AppProvider } from '@/providers/AppProvider';
import { ProfileModalSlot } from '@/providers/ProfileModalSlot';
import { Lora } from 'next/font/google';
import type { Metadata } from 'next';
import { PRODUCT_NAME } from 'ts-shared';
import './globals.css';

const lora = Lora({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-lora',
});

export const metadata: Metadata = {
  title: PRODUCT_NAME,
  description: 'A modern writing application',
};

export default function RootLayout({ children, modal }: { children: ReactNode; modal: ReactNode }) {
  const appVersion = resolveAppVersion();

  return (
    <html lang="fr" suppressHydrationWarning>
      <body className={lora.variable}>
        <AppProvider appVersion={appVersion}>
          {children}
          <ProfileModalSlot>{modal}</ProfileModalSlot>
        </AppProvider>
      </body>
    </html>
  );
}
