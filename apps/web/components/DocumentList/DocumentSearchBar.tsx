import type { ReactNode } from 'react';
import { Search } from 'lucide-react';
import clsx from 'clsx';
import { useTranslations } from '@/i18n/hooks';

interface DocumentSearchBarProps {
  value: string;
  onChange: (value: string) => void;
  trailing?: ReactNode;
}

export function DocumentSearchBar({ value, onChange, trailing }: DocumentSearchBarProps) {
  const t = useTranslations();

  return (
    <div className={clsx(['flex h-12 items-center gap-3', 'mb-6'])}>
      <div className={clsx(['relative min-w-0 flex-1'])}>
        <Search
          className={clsx([
            'pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2',
            'size-4',
            'text-text-muted',
          ])}
          aria-hidden
        />
        <input
          type="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={t('documents.searchPlaceholder')}
          aria-label={t('documents.searchPlaceholder')}
          className={clsx([
            'h-10 w-full',
            'pr-4 pl-10',
            'text-sm text-text-primary placeholder:text-text-muted',
            'bg-surface',
            'rounded-full border border-border-default',
            'focus:border-transparent focus:ring-2 focus:ring-accent focus:outline-none',
          ])}
        />
      </div>
      {trailing}
    </div>
  );
}
