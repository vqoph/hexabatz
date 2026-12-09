import type { ReactNode } from 'react';
import clsx from 'clsx';

type WizardShellProps = {
  title: string;
  subtitle?: string;
  children: ReactNode;
};

export function WizardShell({ title, subtitle, children }: WizardShellProps) {
  return (
    <div className={clsx(['flex items-center justify-center', 'min-h-screen', 'px-4 py-12'])}>
      <div
        className={clsx([
          'flex flex-col',
          'w-full max-w-2xl',
          'p-8 sm:p-10 space-y-6',
          'bg-surface',
          'rounded-2xl border border-gray-100 dark:border-gray-700',
          'shadow-xl',
        ])}
      >
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{subtitle}</p>}
        </div>
        {children}
      </div>
    </div>
  );
}
