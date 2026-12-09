import clsx from 'clsx';
import { ButtonHTMLAttributes, ReactNode } from 'react';

/** Shared 32×32 toolbar chrome (20px icons). Search / Settings / Sync / burger. */
export const iconButtonClassName = clsx(
  'inline-flex size-8 shrink-0 items-center justify-center rounded-md',
  'border-0 bg-transparent p-0',
  'text-icon-muted',
  'transition-[background-color,color] duration-[120ms]',
  'hover:bg-surface-hover hover:text-text-primary',
  'aria-pressed:bg-accent-soft aria-pressed:text-accent-text',
  'aria-pressed:hover:bg-accent-soft aria-pressed:hover:text-accent-text',
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/55 focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
  'disabled:cursor-default disabled:opacity-50',
  'cursor-pointer',
);

export const iconButtonIconClassName = 'size-5';

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
}

export function IconButton({ className, children, type = 'button', ...props }: IconButtonProps) {
  return (
    <button type={type} className={clsx(iconButtonClassName, className)} {...props}>
      {children}
    </button>
  );
}
