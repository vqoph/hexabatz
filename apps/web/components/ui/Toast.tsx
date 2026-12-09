import clsx from 'clsx';
import { useEffect } from 'react';

export type ToastType = 'saving' | 'saved' | 'error';

interface ToastProps {
  type: ToastType;
  message?: string;
  onClose?: () => void;
  duration?: number;
}

export function Toast({ type, message, onClose, duration = 3000 }: ToastProps) {
  useEffect(() => {
    if (type !== 'saving' && onClose) {
      const timer = setTimeout(() => {
        onClose();
      }, duration);
      return () => clearTimeout(timer);
    }
  }, [type, duration, onClose]);

  const getContent = () => {
    switch (type) {
      case 'saving':
        return {
          text: message || 'Saving...',
          icon: '⏳',
          bgColor: 'bg-accent',
        };
      case 'saved':
        return {
          text: message || 'Saved',
          icon: '✓',
          bgColor: 'bg-success',
        };
      case 'error':
        return {
          text: message || 'Error saving',
          icon: '✕',
          bgColor: 'bg-danger',
        };
    }
  };

  const content = getContent();

  return (
    <div
      className={clsx([
        // Layout
        'flex items-center gap-3',
        // Spacing
        'px-4 py-3',
        // Colors
        content.bgColor,
        'text-text-on-accent',
        // Borders
        'rounded-lg',
        // Effects
        'shadow-lg',
        // Animation
        'animate-in slide-in-from-bottom-2 fade-in',
      ])}
    >
      <span className="text-lg">{content.icon}</span>
      <span className="text-sm font-medium">{content.text}</span>
    </div>
  );
}
