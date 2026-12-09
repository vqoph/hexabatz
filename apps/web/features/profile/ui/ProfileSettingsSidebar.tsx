import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useDispatch } from 'react-redux';
import { Link2, LogOut, Settings2, UserRound } from 'lucide-react';
import clsx from 'clsx';
import { AppVersion } from '@/components/AppVersion';
import { useTranslations } from '@/i18n/hooks';
import { clearUser } from '@/store/slices/user.slice';
import { useLogoutMutation } from '@/store/store';

const NAV_ITEMS = [
  {
    href: '/profile',
    labelKey: 'profile.navAccount' as const,
    icon: UserRound,
    match: (pathname: string) => pathname === '/profile' || pathname === '/profile/',
  },
  {
    href: '/profile/preferences',
    labelKey: 'profile.navPreferences' as const,
    icon: Settings2,
    match: (pathname: string) => pathname.startsWith('/profile/preferences'),
  },
  {
    href: '/profile/integrations',
    labelKey: 'profile.navIntegrations' as const,
    icon: Link2,
    match: (pathname: string) => pathname.startsWith('/profile/integrations'),
  },
];

export function ProfileSettingsSidebar() {
  const t = useTranslations();
  const pathname = usePathname();
  const dispatch = useDispatch();
  const [logout, { isLoading: isLoggingOut }] = useLogoutMutation();

  const handleLogout = async () => {
    try {
      await logout().unwrap();
    } catch {
      // Session may already be invalid — still clear local state
    } finally {
      dispatch(clearUser());
      // Hard navigation clears sticky @modal intercept state after soft-nav.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload required after logout
      window.location.href = '/';
    }
  };

  return (
    <aside
      className={clsx([
        'flex shrink-0 flex-col gap-4',
        'border-b border-gray-200 py-4 dark:border-gray-700',
        'md:w-52 md:border-b-0 md:border-r md:py-6 md:pr-6',
      ])}
      data-testid="profile-settings-sidebar"
    >
      <nav className="flex flex-row gap-1 overflow-x-auto md:flex-col md:overflow-visible">
        {NAV_ITEMS.map((item) => {
          const active = item.match(pathname);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              replace
              aria-current={active ? 'page' : undefined}
              className={clsx(
                'inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                active
                  ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-900'
                  : 'text-gray-600 hover:bg-surface-hover hover:text-gray-900 dark:text-gray-300 dark:hover:text-white',
              )}
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              {t(item.labelKey)}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-3">
        <button
          type="button"
          disabled={isLoggingOut}
          onClick={() => void handleLogout()}
          className={clsx([
            'hidden md:inline-flex w-full items-center gap-2 rounded-lg px-3 py-2',
            'text-sm font-medium text-red-600 dark:text-red-400',
            'hover:bg-red-50 dark:hover:bg-red-950/30',
            'disabled:opacity-60',
          ])}
        >
          <LogOut className="size-4 shrink-0" aria-hidden />
          {isLoggingOut ? t('common.loading') : t('common.logout')}
        </button>
        <AppVersion className="px-3" />
      </div>
    </aside>
  );
}
