import { ReactNode, useEffect, useState } from 'react';
import clsx from 'clsx';
import { useTranslations } from '@/i18n/hooks';

const PANEL_MS = 300;

interface PanelProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function Panel({ isOpen, onClose, title, children, footer }: PanelProps) {
  const t = useTranslations();
  const [mounted, setMounted] = useState(isOpen);
  const [entered, setEntered] = useState(false);

  if (isOpen && !mounted) {
    setMounted(true);
  }

  if (!isOpen && entered) {
    setEntered(false);
  }

  useEffect(() => {
    if (isOpen) {
      // Wait two frames so the closed transform paints before entering.
      let inner = 0;
      const outer = requestAnimationFrame(() => {
        inner = requestAnimationFrame(() => setEntered(true));
      });
      return () => {
        cancelAnimationFrame(outer);
        cancelAnimationFrame(inner);
      };
    }

    const timeout = window.setTimeout(() => setMounted(false), PANEL_MS);
    return () => window.clearTimeout(timeout);
  }, [isOpen]);

  useEffect(() => {
    if (!mounted) return;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [mounted]);

  if (!mounted) return null;

  return (
    <>
      <div
        className={clsx(
          'fixed inset-0 z-40 bg-black/50 backdrop-blur-sm',
          'transition-opacity duration-300 ease-out',
          'motion-reduce:transition-none',
          entered ? 'opacity-100' : 'opacity-0',
        )}
        onClick={onClose}
        aria-hidden
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={clsx(
          'fixed right-0 top-0 bottom-0 z-50',
          'w-full max-w-2xl',
          'bg-surface-solid shadow-2xl',
          'flex flex-col',
          'transition-transform duration-300 ease-out',
          'motion-reduce:transition-none',
          entered ? 'translate-x-0' : 'translate-x-full',
        )}
      >
        <div
          className={clsx(
            'flex items-center justify-between',
            'px-6 py-4',
            'bg-surface-solid',
            'border-b border-border-default',
          )}
        >
          <h2 className="text-xl font-bold text-text-primary">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className={clsx(
              'inline-flex size-9 items-center justify-center rounded-md',
              'border border-border-default bg-surface',
              'text-text-primary',
              'hover:bg-surface-hover hover:border-border-strong',
              'transition-[background-color,border-color,color] duration-200',
              'cursor-pointer',
              'focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/55',
            )}
            aria-label={t('common.close')}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.25}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 py-6">
          {children}
        </div>

        {footer ? (
          <div
            className={clsx(
              'flex items-center justify-end gap-3',
              'px-6 py-4',
              'border-t border-border-default',
              'bg-surface-solid-hover',
            )}
          >
            {footer}
          </div>
        ) : null}
      </div>
    </>
  );
}
