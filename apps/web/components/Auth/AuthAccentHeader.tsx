import Image from 'next/image';
import clsx from 'clsx';
import { PRODUCT_NAME } from 'ts-shared';

const AUTH_LOGO_WIDTH = 1410;
const AUTH_LOGO_HEIGHT = 822;

/**
 * Auth accent header — brand background PNG + auth logo.
 */
export function AuthAccentHeader() {
  return (
    <header
      className={clsx([
        'relative flex w-full shrink-0 items-center justify-center overflow-hidden',
        'h-60',
      ])}
    >
      <Image
        src="/brand/auth-header-bg.png"
        alt=""
        aria-hidden
        fill
        priority
        className="object-cover object-center"
        sizes="100vw"
      />
      <Image
        src="/brand/logo-auth.png"
        alt={PRODUCT_NAME}
        width={AUTH_LOGO_WIDTH}
        height={AUTH_LOGO_HEIGHT}
        priority
        className="relative z-10 h-[145px] w-auto select-none"
        draggable={false}
      />
    </header>
  );
}
