'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Parallel-route intercepts keep the `@modal` slot mounted after soft-nav away
 * from `/profile` (e.g. logout → login → `/documents`). Only render the slot
 * when the URL still matches profile settings.
 */
export function ProfileModalSlot({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  if (!pathname.startsWith('/profile')) {
    return null;
  }

  return children;
}
