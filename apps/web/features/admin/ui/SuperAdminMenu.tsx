import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSelector } from 'react-redux';
import { Shield } from 'lucide-react';
import clsx from 'clsx';
import { useTranslations } from '@/i18n/hooks';
import type { RootState } from '@/store/store';

/** Admin destinations shown in the super-admin menu. Add entries here as new pages land. */
const SUPER_ADMIN_LINKS = [
  {
    href: '/admin/users',
    labelKey: 'admin.menu.usersAndInvitations',
  },
] as const;

export function SuperAdminMenu() {
  const t = useTranslations();
  const { user } = useSelector((state: RootState) => state.user);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  if (user?.isSuperAdmin !== true) {
    return null;
  }

  return (
    <div className={clsx(['relative shrink-0'])} ref={menuRef}>
      <button
        type="button"
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        aria-label={t('nav.adminMenu')}
        title={t('nav.adminMenu')}
        onClick={() => setMenuOpen((open) => !open)}
        className={clsx([
          'flex size-8 items-center justify-center rounded-lg',
          'text-gray-500 dark:text-gray-400',
          'transition-colors duration-200',
          'hover:text-gray-700 dark:hover:text-gray-200',
          'focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70',
        ])}
      >
        <Shield className="size-4" aria-hidden />
      </button>
      {menuOpen && (
        <div
          role="menu"
          className={clsx([
            'absolute right-0 z-30 mt-2',
            'min-w-48',
            'py-1',
            'bg-surface-solid',
            'rounded-lg border border-gray-200 dark:border-gray-700',
            'shadow-lg',
            'scroll-chain-none',
          ])}
        >
          {SUPER_ADMIN_LINKS.map((item) => (
            <Link
              key={item.href}
              role="menuitem"
              href={item.href}
              onClick={() => setMenuOpen(false)}
              className={clsx([
                'block',
                'px-4 py-2',
                'text-sm text-gray-700 dark:text-gray-200',
                'hover:bg-surface-solid-hover',
              ])}
            >
              {t(item.labelKey)}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
