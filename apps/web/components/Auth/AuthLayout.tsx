import { ReactNode } from 'react';
import clsx from 'clsx';
import { AppVersion } from '@/components/AppVersion';
import { AuthAccentHeader } from './AuthAccentHeader';

interface AuthLayoutProps {
  children: ReactNode;
}

/**
 * Login / register shell: accent header + centered auth form column (Figma Login / Light).
 */
export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className={clsx(['flex min-h-screen flex-col', 'bg-page'])}>
      <AuthAccentHeader />
      <main className={clsx(['flex flex-1 flex-col items-center', 'w-full', 'px-4 pb-12'])}>
        <div className={clsx(['w-full max-w-md', 'p-10'])}>{children}</div>
        <AppVersion className="mt-auto pt-6 text-center" />
      </main>
    </div>
  );
}
