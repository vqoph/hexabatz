import { describe, expect, it } from 'vitest';
import { CloudAlert, CloudCheck, CloudUpload } from 'lucide-react';
import { cloudSyncPhase, cloudSyncViewModel, type SaveStatus } from './cloudSyncPhase';

describe('cloudSyncPhase', () => {
  it('maps saving to syncing', () => {
    expect(cloudSyncPhase({ type: 'saving' }, false)).toEqual({ kind: 'syncing' });
  });

  it('maps error with message', () => {
    expect(cloudSyncPhase({ type: 'error', message: 'boom' }, true)).toEqual({
      kind: 'error',
      message: 'boom',
    });
  });

  it('maps saved to emphasized synced', () => {
    expect(cloudSyncPhase({ type: 'saved' }, false)).toEqual({
      kind: 'synced',
      emphasized: true,
    });
  });

  it('maps saved + dirty to pending', () => {
    expect(cloudSyncPhase({ type: 'saved' }, true)).toEqual({ kind: 'pending' });
  });

  it('maps idle + dirty to pending', () => {
    expect(cloudSyncPhase({ type: 'idle' }, true)).toEqual({ kind: 'pending' });
  });

  it('maps idle + clean to muted synced', () => {
    expect(cloudSyncPhase({ type: 'idle' }, false)).toEqual({
      kind: 'synced',
      emphasized: false,
    });
  });

  it('ignores dirty flag while saving', () => {
    const status: SaveStatus = { type: 'saving' };
    expect(cloudSyncPhase(status, true).kind).toBe('syncing');
  });
});

describe('cloudSyncViewModel', () => {
  it('maps synced muted', () => {
    expect(cloudSyncViewModel({ kind: 'synced', emphasized: false })).toMatchObject({
      Icon: CloudCheck,
      className: 'text-icon-muted',
      labelKey: 'syncSynced',
      interactive: false,
    });
  });

  it('maps synced emphasized', () => {
    expect(cloudSyncViewModel({ kind: 'synced', emphasized: true })).toMatchObject({
      Icon: CloudCheck,
      className: 'text-success',
      labelKey: 'syncSynced',
      interactive: false,
    });
  });

  it('maps pending as interactive upload', () => {
    expect(cloudSyncViewModel({ kind: 'pending' })).toMatchObject({
      Icon: CloudUpload,
      className: 'text-accent-text',
      labelKey: 'syncNow',
      hintKey: 'syncNowHint',
      interactive: true,
    });
  });

  it('maps syncing as non-interactive upload', () => {
    expect(cloudSyncViewModel({ kind: 'syncing' })).toMatchObject({
      Icon: CloudUpload,
      className: 'text-icon-muted',
      labelKey: 'syncing',
      interactive: false,
    });
  });

  it('maps error with override message', () => {
    expect(cloudSyncViewModel({ kind: 'error', message: '  boom  ' })).toMatchObject({
      Icon: CloudAlert,
      className: 'text-danger',
      labelKey: 'syncFailed',
      labelOverride: 'boom',
      hintKey: 'syncRetryHint',
      interactive: true,
    });
  });

  it('maps blank error message to default key', () => {
    expect(cloudSyncViewModel({ kind: 'error', message: '   ' }).labelOverride).toBeUndefined();
  });
});
