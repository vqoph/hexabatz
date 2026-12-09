import clsx from 'clsx';
import { ReactNode, useEffect } from 'react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  /** Backdrop classes (default: black at 50% opacity). */
  backdropClassName?: string;
}

export function Modal({
  isOpen,
  onClose,
  title,
  children,
  footer,
  backdropClassName = 'bg-black/50',
}: ModalProps) {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className={clsx([
        // Layout
        'fixed inset-0 z-50',
        // Layout
        'flex items-center justify-center',
        // Colors
        backdropClassName,
        // Spacing
        'p-4',
      ])}
      onClick={onClose}
    >
      <div
        className={clsx([
          // Sizing
          'w-full max-w-2xl max-h-[90vh]',
          // Layout
          'flex flex-col',
          // Colors – opaque panel (surface token is translucent by design)
          'bg-surface-solid',
          // Borders
          'rounded-2xl',
          // Effects
          'shadow-2xl',
          // Spacing
          'overflow-hidden',
        ])}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={clsx([
            // Layout
            'flex justify-between items-center',
            // Spacing
            'px-6 py-4',
            // Colors
            'bg-surface-solid',
            // Borders
            'border-b border-border-default',
          ])}
        >
          <h3
            className={clsx([
              // Typography
              'text-xl font-bold text-text-primary',
            ])}
          >
            {title}
          </h3>
          <button
            onClick={onClose}
            className={clsx([
              // Sizing
              'w-8 h-8',
              // Layout
              'flex items-center justify-center',
              // Colors
              'text-text-muted',
              // Borders
              'rounded-lg',
              // Transitions
              'transition-colors duration-200',
              // Interactivity
              'hover:bg-surface-solid-hover hover:text-text-secondary',
            ])}
          >
            ×
          </button>
        </div>
        <div
          className={clsx([
            // Spacing
            'px-6 py-4',
            // Layout
            'flex-1 min-h-0 overflow-y-auto overscroll-contain',
          ])}
        >
          {children}
        </div>
        {footer && (
          <div
            className={clsx([
              // Layout
              'flex justify-end gap-3',
              // Spacing
              'px-6 py-4',
              // Borders
              'border-t border-border-default',
            ])}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
