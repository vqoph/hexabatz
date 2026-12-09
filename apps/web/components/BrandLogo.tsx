import Image from 'next/image';
import Link from 'next/link';
import clsx from 'clsx';
import { PRODUCT_NAME } from 'ts-shared';

interface BrandLogoProps {
  className?: string;
  /** Destination when the logo is clicked. Defaults to the documents library. */
  href?: string;
}

interface BrandMarkProps {
  className?: string;
  /** Destination when the mark is clicked. Defaults to home / sign-in. */
  href?: string;
}

const LOGO_WIDTH = 1494;
const LOGO_HEIGHT = 396;

const MARK_WIDTH = 223;
const MARK_HEIGHT = 209;

/** Inline brand lockup — light / dark PNG from design. */
export function BrandLogo({ className, href = '/documents' }: BrandLogoProps) {
  return (
    <Link
      href={href}
      className={clsx([
        'inline-flex h-14 shrink-0 items-center',
        'rounded-md',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2',
        className,
      ])}
      aria-label={PRODUCT_NAME}
    >
      <Image
        src="/brand/logo-inline-light.png"
        alt=""
        aria-hidden
        width={LOGO_WIDTH}
        height={LOGO_HEIGHT}
        className="h-full w-auto select-none dark:hidden"
        draggable={false}
        priority
      />
      <Image
        src="/brand/logo-inline-dark.png"
        alt=""
        aria-hidden
        width={LOGO_WIDTH}
        height={LOGO_HEIGHT}
        className="hidden h-full w-auto select-none dark:block"
        draggable={false}
        priority
      />
    </Link>
  );
}

/** Discrete pictogram — for public share chrome (low opacity watermark). */
export function BrandMark({ className, href = '/' }: BrandMarkProps) {
  return (
    <Link
      href={href}
      className={clsx(
        'inline-flex shrink-0 items-center rounded-md',
        'opacity-[0.16] transition-opacity hover:opacity-40',
        'focus:outline-none focus-visible:opacity-40 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2',
        className,
      )}
      aria-label={PRODUCT_NAME}
      data-testid="brand-mark"
    >
      <Image
        src="/brand/logo-mark.svg"
        alt=""
        aria-hidden
        width={MARK_WIDTH}
        height={MARK_HEIGHT}
        className="h-7 w-auto select-none"
        draggable={false}
      />
    </Link>
  );
}
