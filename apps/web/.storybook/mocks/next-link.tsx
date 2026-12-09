import type { AnchorHTMLAttributes, ReactNode } from 'react';

/**
 * Storybook stub for `next/link`.
 * Aliased in `.storybook/main.ts` so navigation components render as anchors.
 */
type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  replace?: boolean;
  scroll?: boolean;
  prefetch?: boolean | null;
  children?: ReactNode;
};

export default function Link({
  href,
  children,
  replace: _replace,
  scroll: _scroll,
  prefetch: _prefetch,
  ...props
}: LinkProps) {
  return (
    <a href={href} {...props}>
      {children}
    </a>
  );
}
