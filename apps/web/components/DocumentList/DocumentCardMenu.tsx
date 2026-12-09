import { useEffect, useRef } from 'react';
import { MoreHorizontal } from 'lucide-react';
import clsx from 'clsx';

export interface DocumentCardMenuProps {
  documentId: string;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onRequestSyncGoogle?: () => void;
  isSyncingGoogle?: boolean;
  isDuplicating?: boolean;
  syncGoogleLabel?: string;
  duplicateLabel: string;
  deleteLabel: string;
  menuLabel: string;
}

export function DocumentCardMenu({
  documentId,
  open,
  onToggle,
  onClose,
  onDuplicate,
  onDelete,
  onRequestSyncGoogle,
  isSyncingGoogle,
  isDuplicating,
  syncGoogleLabel,
  duplicateLabel,
  deleteLabel,
  menuLabel,
}: DocumentCardMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onClose();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  return (
    <div
      className={clsx(['relative shrink-0'])}
      ref={menuRef}
      onClick={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        aria-label={menuLabel}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-controls={`document-menu-${documentId}`}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          onToggle();
        }}
        className={clsx([
          // Layout
          'flex items-center justify-center',
          // Sizing
          'h-8 w-8',
          // Colors
          'text-gray-500 dark:text-gray-400',
          // Borders
          'rounded-full',
          // Interactivity
          'hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-800 dark:hover:text-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500',
        ])}
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>
      {open && (
        <div
          id={`document-menu-${documentId}`}
          role="menu"
          className={clsx([
            // Positioning
            'absolute right-0 z-20 mt-1',
            // Sizing
            'min-w-40',
            // Spacing
            'py-1',
            // Colors
            'bg-surface-solid',
            // Borders
            'rounded-lg border border-gray-200 dark:border-gray-700',
            // Effects
            'shadow-lg',
            // Scroll: don't chain to the documents list behind the menu
            'scroll-chain-none',
          ])}
        >
          {onRequestSyncGoogle && syncGoogleLabel && (
            <button
              role="menuitem"
              type="button"
              disabled={isSyncingGoogle}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onRequestSyncGoogle();
              }}
              className={clsx([
                'block w-full text-left',
                'px-3 py-2',
                'text-sm text-gray-700 dark:text-gray-200',
                'hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer',
                'disabled:opacity-50 disabled:cursor-not-allowed',
              ])}
            >
              {isSyncingGoogle ? `${syncGoogleLabel}…` : syncGoogleLabel}
            </button>
          )}
          <button
            role="menuitem"
            type="button"
            disabled={isDuplicating}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onDuplicate();
            }}
            className={clsx([
              'block w-full text-left',
              'px-3 py-2',
              'text-sm text-gray-700 dark:text-gray-200',
              'hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer',
              'disabled:opacity-50 disabled:cursor-not-allowed',
            ])}
          >
            {isDuplicating ? `${duplicateLabel}…` : duplicateLabel}
          </button>
          <button
            role="menuitem"
            type="button"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onDelete();
            }}
            className={clsx([
              // Layout
              'block w-full text-left',
              // Spacing
              'px-3 py-2',
              // Typography
              'text-sm text-red-600 dark:text-red-400',
              // Interactivity
              'hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer',
            ])}
          >
            {deleteLabel}
          </button>
        </div>
      )}
    </div>
  );
}
