import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import { Heading, Heading1, Heading2, Heading3, Pilcrow } from 'lucide-react';
import type { Editor } from '@tiptap/react';
import { useTranslations } from '@/i18n/hooks';
import { FormatToolbarButton } from './FormatToolbarButton';
import { formatToolbarIconClassName } from '../helpers/formatToolbarClasses';

type FormatHeadingMenuProps = {
  editor: Editor | null;
  disabled: boolean;
};

const PANEL_OFFSET_PX = 4;

export function FormatHeadingMenu({ editor, disabled }: FormatHeadingMenuProps) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [panelPosition, setPanelPosition] = useState<{ top: number; left: number } | null>(null);
  const panelId = useId();

  const updatePanelPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    setPanelPosition({ top: rect.bottom + PANEL_OFFSET_PX, left: rect.left });
  }, []);

  const activeLevel = editor?.isActive('heading', { level: 1 })
    ? 1
    : editor?.isActive('heading', { level: 2 })
      ? 2
      : editor?.isActive('heading', { level: 3 })
        ? 3
        : null;

  useLayoutEffect(() => {
    if (!open) return;
    updatePanelPosition();
    window.addEventListener('resize', updatePanelPosition);
    window.addEventListener('scroll', updatePanelPosition, true);
    return () => {
      window.removeEventListener('resize', updatePanelPosition);
      window.removeEventListener('scroll', updatePanelPosition, true);
    };
  }, [open, updatePanelPosition]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (triggerRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      setOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    let pointerListenerAttached = false;
    const frame = requestAnimationFrame(() => {
      document.addEventListener('mousedown', handlePointerDown);
      pointerListenerAttached = true;
    });
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      if (pointerListenerAttached) {
        document.removeEventListener('mousedown', handlePointerDown);
      }
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const menuLabel = t('documents.formatHeadingMenu');
  const triggerIcon =
    activeLevel === 1 ? (
      <Heading1 className={formatToolbarIconClassName} />
    ) : activeLevel === 2 ? (
      <Heading2 className={formatToolbarIconClassName} />
    ) : activeLevel === 3 ? (
      <Heading3 className={formatToolbarIconClassName} />
    ) : (
      <Heading className={formatToolbarIconClassName} />
    );

  const runHeading = (level: 1 | 2 | 3) => {
    editor?.chain().focus().toggleHeading({ level }).run();
    setOpen(false);
  };

  const clearHeading = () => {
    editor?.chain().focus().setParagraph().run();
    setOpen(false);
  };

  const menuItemClassName = clsx(
    'flex w-full cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-left text-sm',
    'text-text-primary hover:bg-surface-hover',
    'focus:outline-none focus-visible:bg-surface-hover',
  );

  const panel =
    open && panelPosition
      ? createPortal(
          <div
            ref={panelRef}
            id={panelId}
            role="menu"
            aria-label={menuLabel}
            className={clsx(
              'fixed z-50 min-w-[10rem]',
              'rounded-lg border border-border-default bg-surface-solid p-1 shadow-lg',
              'scroll-chain-none',
            )}
            style={{ top: panelPosition.top, left: panelPosition.left }}
          >
            <button
              type="button"
              role="menuitem"
              className={menuItemClassName}
              data-testid="format-h1"
              onClick={() => runHeading(1)}
            >
              <Heading1 className="size-4 shrink-0" aria-hidden />
              {t('documents.formatHeading1')}
            </button>
            <button
              type="button"
              role="menuitem"
              className={menuItemClassName}
              data-testid="format-h2"
              onClick={() => runHeading(2)}
            >
              <Heading2 className="size-4 shrink-0" aria-hidden />
              {t('documents.formatHeading2')}
            </button>
            <button
              type="button"
              role="menuitem"
              className={menuItemClassName}
              data-testid="format-h3"
              onClick={() => runHeading(3)}
            >
              <Heading3 className="size-4 shrink-0" aria-hidden />
              {t('documents.formatHeading3')}
            </button>
            {activeLevel !== null ? (
              <button
                type="button"
                role="menuitem"
                className={menuItemClassName}
                data-testid="format-heading-clear"
                onClick={clearHeading}
              >
                <Pilcrow className="size-4 shrink-0" aria-hidden />
                {t('documents.formatHeadingClear')}
              </button>
            ) : null}
          </div>,
          document.body,
        )
      : null;

  return (
    <div className={clsx('relative shrink-0')} ref={triggerRef}>
      <FormatToolbarButton
        label={menuLabel}
        active={activeLevel !== null}
        disabled={disabled}
        testId="format-heading-menu"
        ariaExpanded={open}
        ariaHaspopup="menu"
        ariaControls={open ? panelId : undefined}
        onClick={() => setOpen((wasOpen) => !wasOpen)}
      >
        {triggerIcon}
      </FormatToolbarButton>
      {panel}
    </div>
  );
}
