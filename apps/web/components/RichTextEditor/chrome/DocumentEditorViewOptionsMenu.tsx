import { useEffect, useId, useRef, useState } from 'react';
import { Eye } from 'lucide-react';
import clsx from 'clsx';
import { IconButton, iconButtonIconClassName } from '@/components/ui/IconButton';
import { useTranslations } from '@/i18n/hooks';
import {
  DocumentEditorLayoutControls,
  type DocumentEditorLayoutControlsProps,
} from './DocumentEditorLayoutControls';

type DocumentEditorViewOptionsMenuProps = DocumentEditorLayoutControlsProps;

export function DocumentEditorViewOptionsMenu(props: DocumentEditorViewOptionsMenuProps) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const label = t('documents.viewOptions');

  return (
    <div className={clsx('relative shrink-0')} ref={menuRef}>
      <IconButton
        data-testid="document-view-options"
        title={label}
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-controls={panelId}
        onClick={() => setOpen((wasOpen) => !wasOpen)}
      >
        <Eye className={iconButtonIconClassName} aria-hidden />
      </IconButton>
      {open ? (
        <div
          id={panelId}
          role="menu"
          className={clsx(
            'absolute right-0 z-20 mt-1',
            'w-max max-w-[calc(100vw-1rem)]',
            'rounded-lg border border-border-default bg-surface-solid p-2 shadow-lg',
            'scroll-chain-none overflow-x-auto',
          )}
        >
          <div
            className={clsx('flex flex-nowrap items-center gap-1 whitespace-nowrap', '*:shrink-0')}
          >
            <DocumentEditorLayoutControls {...props} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
