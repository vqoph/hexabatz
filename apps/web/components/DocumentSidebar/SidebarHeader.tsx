import { ChevronsLeft } from 'lucide-react';
import clsx from 'clsx';
import { useTranslations } from '@/i18n/hooks';

interface SidebarHeaderProps {
  title: string;
  onCollapse: () => void;
}

export function SidebarHeader({ title, onCollapse }: SidebarHeaderProps) {
  const t = useTranslations();
  return (
    <div
      className={clsx([
        // Layout
        'flex items-center justify-between',
        // Spacing
        'p-4',
        // Borders
        'border-b border-border-default',
        // Colors
        'bg-surface',
      ])}
    >
      <h2
        className={clsx([
          // Typography
          'text-sm font-semibold text-text-primary',
          // Layout
          'truncate',
        ])}
        title={title}
      >
        {title}
      </h2>
      <button
        onClick={onCollapse}
        className={clsx([
          // Colors
          'text-icon-muted hover:text-text-primary',
          // Transitions
          'transition-colors',
        ])}
        aria-label={t('sidebar.collapseSidebar')}
      >
        <ChevronsLeft className="w-5 h-5" />
      </button>
    </div>
  );
}
