import type { ReactNode } from 'react';
import {
  formatToolbarBtnClassName,
  formatToolbarQuietBtnClassName,
} from '../helpers/formatToolbarClasses';

type FormatToolbarButtonProps = {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
  testId?: string;
  ariaExpanded?: boolean;
  ariaHaspopup?: boolean | 'menu';
  ariaControls?: string;
  /** Quieter chrome for secondary controls (e.g. group expand chevrons). */
  variant?: 'default' | 'quiet';
};

export function FormatToolbarButton({
  label,
  active,
  disabled,
  onClick,
  children,
  testId,
  ariaExpanded,
  ariaHaspopup,
  ariaControls,
  variant = 'default',
}: FormatToolbarButtonProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      aria-expanded={ariaExpanded}
      aria-haspopup={ariaHaspopup}
      aria-controls={ariaControls}
      disabled={disabled}
      onClick={onClick}
      data-testid={testId}
      className={variant === 'quiet' ? formatToolbarQuietBtnClassName : formatToolbarBtnClassName}
    >
      {children}
    </button>
  );
}
