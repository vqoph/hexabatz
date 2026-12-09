'use client';

import { Suspense, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useSelector } from 'react-redux';
import clsx from 'clsx';
import { AdminInvitationsSection } from '@/features/admin/ui/AdminInvitationsSection';
import { AdminUsersSection } from '@/features/admin/ui/AdminUsersSection';
import { SuperAdminMenu } from '@/features/admin/ui/SuperAdminMenu';
import { BrandLogo } from '@/components/BrandLogo';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { TabPanel, Tabs } from '@/components/ui/Tabs';
import { useTranslations } from '@/i18n/hooks';
import type { RootState } from '@/store/store';

type AdminUsersTab = 'invitations' | 'users';

function parseAdminUsersTab(value: string | null): AdminUsersTab {
  return value === 'users' ? 'users' : 'invitations';
}

function AdminUsersPageContent() {
  const t = useTranslations();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user, isLoading: isUserLoading } = useSelector((state: RootState) => state.user);

  const isSuperAdmin = user?.isSuperAdmin === true;
  const activeTab = parseAdminUsersTab(searchParams.get('tab'));

  useEffect(() => {
    if (isUserLoading) return;
    if (!user) {
      router.replace('/');
      return;
    }
    if (!isSuperAdmin) {
      router.replace('/documents');
    }
  }, [user, isUserLoading, isSuperAdmin, router]);

  const handleTabChange = (id: AdminUsersTab) => {
    const params = new URLSearchParams(searchParams.toString());
    if (id === 'invitations') {
      params.delete('tab');
    } else {
      params.set('tab', id);
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  if (isUserLoading || !user || !isSuperAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface">
        <p className="text-sm text-text-secondary">{t('common.loading')}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface" data-testid="admin-users-page">
      <div
        className={clsx([
          'flex w-full items-center justify-between',
          'px-8 pt-5 sm:px-10',
          'lg:px-9.5',
        ])}
      >
        <BrandLogo />
        <div className={clsx(['flex items-center gap-1'])}>
          <SuperAdminMenu />
          <ThemeSwitcher compact />
        </div>
      </div>

      <div className={clsx(['mx-auto w-full max-w-250', 'space-y-10 px-4 pt-5 pb-12 sm:px-6'])}>
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-text-primary">{t('admin.title')}</h1>
            <p className="mt-1 text-sm text-text-secondary">{t('admin.subtitle')}</p>
          </div>
          <Link
            href="/documents"
            className="text-sm font-medium text-text-secondary underline-offset-2 hover:text-text-primary hover:underline"
          >
            {t('documents.backToDocuments')}
          </Link>
        </header>

        <Tabs
          items={[
            { id: 'invitations', label: t('admin.invitationsTitle') },
            { id: 'users', label: t('admin.usersTitle') },
          ]}
          value={activeTab}
          onChange={handleTabChange}
          ariaLabel={t('admin.tabsAriaLabel')}
          idPrefix="admin-users"
          testId="admin-users-tabs"
          tabTestIdPrefix="admin-users-tab"
        >
          <TabPanel id="invitations">
            <AdminInvitationsSection />
          </TabPanel>
          <TabPanel id="users">
            <AdminUsersSection />
          </TabPanel>
        </Tabs>
      </div>
    </div>
  );
}

export default function AdminUsersPage() {
  const t = useTranslations();

  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-surface">
          <p className="text-sm text-text-secondary">{t('common.loading')}</p>
        </div>
      }
    >
      <AdminUsersPageContent />
    </Suspense>
  );
}
