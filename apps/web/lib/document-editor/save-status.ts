/** Autosave / manual-save feedback states — mirrors iOS `SaveStatus`. */
export type SaveStatus =
  | { type: 'idle' }
  | { type: 'saving' }
  | { type: 'saved' }
  | { type: 'error'; message?: string | null };
