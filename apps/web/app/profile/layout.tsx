'use client';

import type { ReactNode } from 'react';
import { ProfileSettingsOverlay } from '@/features/profile/ui/ProfileSettingsOverlay';

export default function ProfileLayout({ children }: { children: ReactNode }) {
  return <ProfileSettingsOverlay>{children}</ProfileSettingsOverlay>;
}
