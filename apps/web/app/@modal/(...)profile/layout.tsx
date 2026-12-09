'use client';

import type { ReactNode } from 'react';
import { ProfileSettingsOverlay } from '@/features/profile/ui/ProfileSettingsOverlay';

/** Soft-nav intercept: keeps the current page mounted under the settings overlay. */
export default function InterceptedProfileLayout({ children }: { children: ReactNode }) {
  return <ProfileSettingsOverlay>{children}</ProfileSettingsOverlay>;
}
