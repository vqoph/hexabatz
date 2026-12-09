import clsx from 'clsx';

/** Segmented control shell (visual/source, layout, scroll width, canvas align). */
export const editorModeToggleClassName = clsx(
  'inline-flex shrink-0 rounded border border-border-default bg-surface p-0.5',
);

export const editorModeToggleIconClassName = 'size-4 shrink-0';

export const editorModeToggleBtnClassName = clsx(
  'inline-flex min-h-6 min-w-8 cursor-pointer items-center justify-center rounded border-0',
  'bg-transparent px-2 py-1 text-text-secondary',
  'transition-[background-color,color] duration-[120ms]',
  'hover:bg-surface-hover',
  'aria-pressed:bg-accent aria-pressed:text-text-on-accent',
  'aria-pressed:hover:bg-accent aria-pressed:hover:text-text-on-accent',
);

/** Display-only options (Pages / Facing): muted when idle. */
export const editorModeToggleBtnReaderClassName = clsx(
  'aria-[pressed=false]:text-icon-muted aria-[pressed=false]:opacity-[0.72]',
  'aria-[pressed=false]:hover:text-text-secondary aria-[pressed=false]:hover:opacity-90',
  'aria-pressed:opacity-100',
);
