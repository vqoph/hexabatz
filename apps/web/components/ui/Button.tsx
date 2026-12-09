import clsx from 'clsx';
import { ButtonHTMLAttributes, ReactNode } from 'react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger';
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={clsx(
        [
          // Layout
          'flex justify-center items-center',
          // Typography
          'font-semibold',
          // Borders
          'rounded-lg',
          // Transitions
          'transition-all duration-200 transform',
          // Interactivity
          'focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-surface-solid active:scale-95',
          'disabled:opacity-50 disabled:cursor-not-allowed',

          // Misc
          'cursor-pointer',
        ],
        size === 'sm' && ['px-3 py-1.5', 'text-xs'],
        size === 'md' && ['px-4 py-2', 'text-sm'],
        size === 'lg' && ['px-6 py-3', 'text-base'],
        variant === 'primary' && [
          // Colors
          'text-text-on-accent bg-accent',
          // Effects
          'shadow-md',
          // Interactivity
          'hover:bg-accent-hover hover:scale-105 focus:ring-accent',
        ],
        variant === 'secondary' && [
          // Typography
          'text-text-primary',
          // Colors
          'bg-surface',
          // Borders
          'border border-border-strong',
          // Effects
          'shadow-sm',
          // Interactivity
          'hover:bg-surface-hover hover:scale-105 focus:ring-accent',
        ],
        variant === 'danger' && [
          // Colors
          'text-text-on-accent bg-danger',
          // Effects
          'shadow-md',
          // Interactivity
          'hover:bg-danger-hover hover:scale-105 focus:ring-danger',
        ],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
