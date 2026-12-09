'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import { GoogleDocsWizard } from '@/features/google-integrations/ui/GoogleDocsWizard';
import type { RootState } from '@/store/store';

export default function GoogleDocsIntegrationPage() {
  const router = useRouter();
  const { user, isLoading: isUserLoading } = useSelector((state: RootState) => state.user);

  useEffect(() => {
    if (!isUserLoading && !user) {
      router.push('/');
    }
  }, [user, isUserLoading, router]);

  if (isUserLoading || !user) {
    return null;
  }

  return (
    <GoogleDocsWizard
      onCancel={() => router.back()}
      onSyncSuccess={() => router.push('/documents')}
    />
  );
}
