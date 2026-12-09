import { MOBILE_VIEWPORT_MQ } from '@/lib/platform/mobileViewport';
import { useMediaQuery } from '@/hooks/useMediaQuery';

export { MOBILE_VIEWPORT_MQ } from '@/lib/platform/mobileViewport';

/** True when the browser viewport is phone-width (layout chrome / drawer nav). */
export function useMobileViewport(): boolean {
  return useMediaQuery(MOBILE_VIEWPORT_MQ);
}
