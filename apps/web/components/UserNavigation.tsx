import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useDispatch, useSelector } from 'react-redux';
import Link from 'next/link';
import { clearUser } from '@/store/slices/user.slice';
import { useLogoutMutation } from '@/store/store';
import type { RootState } from '@/store/store';
import clsx from 'clsx';
import { useTranslations } from '@/i18n/hooks';

function getInitials(name?: string | null, email?: string | null): string {
  const source = name?.trim() || email?.trim() || '?';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

interface UserNavigationProps {
  /** `avatar` shows a compact initials button with profile/logout menu (docs library). */
  variant?: 'default' | 'avatar';
}

export function UserNavigation({ variant = 'default' }: UserNavigationProps) {
  const t = useTranslations();
  const router = useRouter();
  const dispatch = useDispatch();
  const { user } = useSelector((state: RootState) => state.user);
  const [logout] = useLogoutMutation();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const handleLogout = async () => {
    try {
      await logout().unwrap();
    } catch {
      // Session may already be invalid or network error - still clear local state
    } finally {
      dispatch(clearUser());
      router.push('/');
    }
  };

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

  if (variant === 'avatar') {
    return (
      <div className={clsx(['relative shrink-0'])} ref={menuRef}>
        <button
          type="button"
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          aria-label={t('common.profile')}
          onClick={() => setMenuOpen((open) => !open)}
          className={clsx([
            // Layout
            'flex items-center justify-center',
            // Sizing
            'h-10 w-10',
            // Typography
            'text-sm font-semibold text-text-on-accent',
            // Colors
            'bg-accent',
            // Borders
            'rounded-full',
            // Transitions
            'transition-all duration-200',
            // Interactivity
            'hover:bg-accent-hover focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 focus:ring-offset-surface-solid',
          ])}
        >
          {getInitials(user?.name, user?.email)}
        </button>
        {menuOpen && (
          <div
            role="menu"
            className={clsx([
              // Positioning
              'absolute right-0 z-30 mt-2',
              // Sizing
              'min-w-40',
              // Spacing
              'py-1',
              // Colors
              'bg-surface-solid',
              // Borders
              'rounded-lg border border-gray-200 dark:border-gray-700',
              // Effects
              'shadow-lg',
              // Scroll: don't chain to the documents page behind the menu
              'scroll-chain-none',
            ])}
          >
            {user && (
              <div
                suppressHydrationWarning
                className={clsx([
                  // Spacing
                  'px-4 py-2',
                  // Typography
                  'text-xs text-gray-500 dark:text-gray-400',
                  // Borders
                  'border-b border-gray-100 dark:border-gray-700',
                ])}
              >
                {user.name || user.email}
              </div>
            )}
            <Link
              role="menuitem"
              href="/profile"
              onClick={() => setMenuOpen(false)}
              className={clsx([
                // Layout
                'block',
                // Spacing
                'px-4 py-2',
                // Typography
                'text-sm text-gray-700 dark:text-gray-200',
                // Interactivity
                'hover:bg-surface-solid-hover',
              ])}
            >
              {t('common.profile')}
            </Link>
            <button
              role="menuitem"
              type="button"
              onClick={() => {
                setMenuOpen(false);
                void handleLogout();
              }}
              className={clsx([
                // Layout
                'block w-full text-left',
                // Spacing
                'px-4 py-2',
                // Typography
                'text-sm text-gray-700 dark:text-gray-200',
                // Interactivity
                'hover:bg-surface-solid-hover cursor-pointer',
              ])}
            >
              {t('common.logout')}
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={clsx(['flex items-center gap-3'])}>
      {user && (
        <span
          suppressHydrationWarning
          className={clsx([
            // Typography
            'text-sm font-medium text-gray-700 dark:text-gray-200',
          ])}
        >
          {user.name || user.email}
        </span>
      )}
      <Link
        href="/profile"
        className={clsx([
          // Spacing
          'px-6 py-3',
          // Typography
          'text-sm font-semibold text-gray-700 dark:text-gray-200',
          // Colors
          'bg-surface',
          // Borders
          'rounded-lg border border-gray-300 dark:border-gray-600',
          // Effects
          'shadow-sm',
          // Transitions
          'transition-all duration-200 transform',
          // Interactivity
          'hover:bg-surface-hover hover:scale-105 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 dark:focus:ring-offset-gray-900 active:scale-95',
        ])}
      >
        {t('common.profile')}
      </Link>
      <button
        onClick={handleLogout}
        className={clsx([
          // Spacing
          'px-6 py-3',
          // Typography
          'text-sm font-semibold text-white',
          // Colors
          'bg-indigo-600 dark:bg-indigo-500',
          // Borders
          'rounded-lg',
          // Effects
          'shadow-md',
          // Transitions
          'transition-all duration-200 transform',
          // Interactivity
          'hover:bg-indigo-700 dark:hover:bg-indigo-600 hover:scale-105 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 dark:focus:ring-offset-gray-900 active:scale-95',
        ])}
      >
        {t('common.logout')}
      </button>
    </div>
  );
}
