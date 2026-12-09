import clsx from 'clsx';

/** Inline format / insert toolbar row (document + note editors). */
export const formatToolbarClassName = clsx(
  'flex min-h-8 shrink-0 grow-0 flex-nowrap items-center gap-[0.15rem]',
);

export const formatToolbarIconClassName = 'size-4';

export const formatToolbarSepClassName = clsx(
  'mx-[0.35rem] inline-block h-[1.15rem] w-px bg-border-default',
);

/** Separator glued to an expand chevron (`>|`). */
export const formatToolbarSepBesideExpandClassName = clsx(
  'ml-0 mr-[0.45rem] inline-block h-[1.15rem] w-px bg-border-default',
);

/**
 * Format toolbar icon control — same hit target family as {@link IconButton},
 * with secondary text + disabled opacity matching the former BEM chrome.
 */
export const formatToolbarBtnClassName = clsx(
  'inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md',
  'border-0 bg-transparent p-0 text-text-secondary',
  'transition-[background-color,color] duration-[120ms]',
  'hover:bg-surface-hover enabled:hover:text-text-primary',
  'aria-pressed:bg-accent-soft aria-pressed:text-accent-text',
  'aria-pressed:hover:bg-accent-soft aria-pressed:hover:text-accent-text',
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/55',
  'focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
  'disabled:cursor-not-allowed disabled:opacity-40',
);

/** Expand/collapse chevron — quieter chrome than format actions. */
export const formatToolbarQuietBtnClassName = clsx(
  'inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-sm',
  'border-0 bg-transparent p-0 text-text-secondary/55',
  'transition-[background-color,color,opacity] duration-[120ms]',
  'hover:bg-transparent enabled:hover:text-text-secondary',
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/45',
  'focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
  'disabled:cursor-not-allowed disabled:opacity-40',
);

export const formatToolbarQuietIconClassName = 'size-3.5';
