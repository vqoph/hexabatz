import clsx from 'clsx';
import { ChevronDown } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';

export type CollapseProps = {
  title: ReactNode;
  children: ReactNode;
  /** Controlled open state. When set, pair with `onOpenChange`. */
  open?: boolean;
  /** Uncontrolled initial open state. Ignored when `open` is set. */
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Secondary line under the title (e.g. timestamp). */
  subtitle?: ReactNode;
  /** Right-aligned header accessory (e.g. revision number). */
  trailing?: ReactNode;
  disabled?: boolean;
  className?: string;
  /** Root element test id. */
  testId?: string;
};

export function Collapse({
  title,
  children,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  subtitle,
  trailing,
  disabled = false,
  className,
  testId,
}: CollapseProps) {
  const generatedId = useId();
  const panelId = `collapse-panel-${generatedId.replace(/:/g, '')}`;
  const isControlled = openProp !== undefined;
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const open = isControlled ? openProp : uncontrolledOpen;

  const setOpen = (next: boolean) => {
    if (!isControlled) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };

  return (
    <div
      className={clsx(
        'rounded-md border border-border-subtle',
        open && 'border-border-default bg-accent-soft/40 dark:bg-surface-solid',
        className,
      )}
      data-testid={testId}
      data-open={open ? 'true' : 'false'}
    >
      <button
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-controls={panelId}
        data-testid={testId ? `${testId}-trigger` : undefined}
        onClick={() => setOpen(!open)}
        className={clsx(
          'flex w-full items-start gap-2 px-3 py-2.5 text-left transition-colors',
          'focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-inset',
          'disabled:cursor-not-allowed disabled:opacity-50',
          !open && 'hover:bg-surface-hover',
        )}
      >
        <ChevronDown
          aria-hidden
          className={clsx(
            'mt-0.5 h-4 w-4 shrink-0 text-text-muted transition-transform duration-200',
            'motion-reduce:transition-none',
            open && 'rotate-180',
          )}
        />
        <span className="min-w-0 flex-1">
          <span className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-text-primary">{title}</span>
            {trailing !== null && trailing !== undefined ? (
              <span className="shrink-0 text-xs tabular-nums text-text-muted">{trailing}</span>
            ) : null}
          </span>
          {subtitle !== null && subtitle !== undefined ? (
            <span className="mt-0.5 block text-xs text-text-muted">{subtitle}</span>
          ) : null}
        </span>
      </button>
      <div
        id={panelId}
        role="region"
        hidden={!open}
        data-testid={testId ? `${testId}-panel` : undefined}
        className="border-t border-border-subtle px-3 py-3"
      >
        {open ? children : null}
      </div>
    </div>
  );
}
