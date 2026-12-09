'use client';

import { Suspense } from 'react';
import { ProfileIntegrationsPanel } from '@/features/profile/ui/ProfileIntegrationsPanel';

export default function ProfileIntegrationsPage() {
  return (
    <Suspense fallback={null}>
      <ProfileIntegrationsPanel />
    </Suspense>
  );
}
