import type { LucideIcon } from 'lucide-react';
import { CloudAlert, CloudCheck, CloudUpload } from 'lucide-react';
import type { SaveStatus } from '@/lib/document-editor/save-status';

export type { SaveStatus } from '@/lib/document-editor/save-status';

export type CloudSyncPhase =
  | { kind: 'synced'; emphasized: boolean }
  | { kind: 'pending' }
  | { kind: 'syncing' }
  | { kind: 'error'; message?: string | null };

/** i18n keys under `documents.*` used by the chrome control. */
export type CloudSyncLabelKey = 'syncSynced' | 'syncNow' | 'syncing' | 'syncFailed';
export type CloudSyncHintKey = 'syncNowHint' | 'syncRetryHint';

export type CloudSyncViewModel = {
  Icon: LucideIcon;
  /** Tailwind semantic text color applied on the icon (avoids IconButton `text-icon-muted` cascade). */
  className: string;
  labelKey: CloudSyncLabelKey;
  /** Prefer this over `labelKey` when the API returned a concrete error string. */
  labelOverride?: string;
  hintKey?: CloudSyncHintKey;
  interactive: boolean;
};

export function cloudSyncPhase(status: SaveStatus, hasUnsavedChanges: boolean): CloudSyncPhase {
  switch (status.type) {
    case 'saving':
      return { kind: 'syncing' };
    case 'error':
      return { kind: 'error', message: status.message };
    case 'saved':
      // Local edits after a successful save leave the green check immediately.
      return hasUnsavedChanges ? { kind: 'pending' } : { kind: 'synced', emphasized: true };
    case 'idle':
      return hasUnsavedChanges ? { kind: 'pending' } : { kind: 'synced', emphasized: false };
  }
}

/** Single switch: phase → icon / chrome class / copy / interactivity. */
export function cloudSyncViewModel(phase: CloudSyncPhase): CloudSyncViewModel {
  switch (phase.kind) {
    case 'synced':
      return {
        Icon: CloudCheck,
        className: phase.emphasized ? 'text-success' : 'text-icon-muted',
        labelKey: 'syncSynced',
        interactive: false,
      };
    case 'pending':
      return {
        Icon: CloudUpload,
        className: 'text-accent-text',
        labelKey: 'syncNow',
        hintKey: 'syncNowHint',
        interactive: true,
      };
    case 'syncing':
      return {
        Icon: CloudUpload,
        className: 'text-icon-muted',
        labelKey: 'syncing',
        interactive: false,
      };
    case 'error': {
      const override = phase.message?.trim();
      return {
        Icon: CloudAlert,
        className: 'text-danger',
        labelKey: 'syncFailed',
        labelOverride: override && override.length > 0 ? override : undefined,
        hintKey: 'syncRetryHint',
        interactive: true,
      };
    }
  }
}
