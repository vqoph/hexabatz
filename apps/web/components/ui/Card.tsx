import clsx from 'clsx';
import { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className }: CardProps) {
  return (
    <div
      className={clsx(
        [
          // Colors
          'bg-surface',
          // Borders
          'rounded-2xl border border-border-subtle',
          // Effects
          'shadow-xl',
          // Spacing
          'p-6',
        ],
        className,
      )}
    >
      {children}
    </div>
  );
}

interface CardHeaderProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}

export function CardHeader({ title, subtitle, action }: CardHeaderProps) {
  return (
    <div
      className={clsx([
        // Layout
        'flex justify-between items-start',
        // Spacing
        'mb-6',
      ])}
    >
      <div>
        <h2
          className={clsx([
            // Typography
            'text-2xl font-bold text-text-primary',
          ])}
        >
          {title}
        </h2>
        {subtitle && (
          <p
            className={clsx([
              // Spacing
              'mt-1',
              // Typography
              'text-sm text-text-muted',
            ])}
          >
            {subtitle}
          </p>
        )}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}
