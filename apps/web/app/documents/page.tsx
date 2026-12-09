'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import { SuperAdminMenu } from '@/features/admin/ui/SuperAdminMenu';
import { BrandLogo } from '@/components/BrandLogo';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { UserNavigation } from '@/components/UserNavigation';
import { DocumentList } from '@/features/document-list/ui/DocumentList';
import { ThumbnailDebugPanel } from '@/features/document-list/ui/ThumbnailDebugPanel';
import type { RootState } from '@/store/store';
import clsx from 'clsx';

export default function DocumentsPage() {
  const router = useRouter();
  const { user, isLoading: isUserLoading } = useSelector((state: RootState) => state.user);

  useEffect(() => {
    if (!isUserLoading && !user) {
      router.push('/');
    }
  }, [user, isUserLoading, router]);

  return (
    <div className={clsx(['min-h-screen'])}>
      {/* Logo row: full page width — logo left, theme switcher right */}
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

      {/* Content column: search + grid follow page flow (Figma 1000px @ x=220) */}
      <div className={clsx(['mx-auto w-full max-w-250', 'px-4 pt-5 pb-8 sm:px-6'])}>
        <DocumentList trailing={<UserNavigation variant="avatar" />} />
        {user?.isSuperAdmin === true ? <ThumbnailDebugPanel /> : null}
      </div>
    </div>
  );
}
