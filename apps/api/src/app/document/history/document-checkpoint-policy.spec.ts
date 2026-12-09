import { CHECKPOINT_MIN_INTERVAL_MS, shouldCreateCheckpoint } from './document-checkpoint-policy';

describe('shouldCreateCheckpoint', () => {
  const base = {
    contentChanged: true,
    msSinceLastCheckpoint: 1_000,
  };

  it('skips when mode is skip', () => {
    expect(shouldCreateCheckpoint({ ...base, mode: 'skip', contentChanged: true })).toBe(false);
  });

  it('skips when content is unchanged', () => {
    expect(
      shouldCreateCheckpoint({
        ...base,
        mode: 'manual',
        contentChanged: false,
      }),
    ).toBe(false);
  });

  it('always checkpoints on manual when content changed', () => {
    expect(
      shouldCreateCheckpoint({
        ...base,
        mode: 'manual',
        msSinceLastCheckpoint: 1,
      }),
    ).toBe(true);
  });

  it('checkpoints auto when no prior checkpoint', () => {
    expect(
      shouldCreateCheckpoint({
        ...base,
        mode: 'auto',
        msSinceLastCheckpoint: null,
      }),
    ).toBe(true);
  });

  it('checkpoints auto when interval elapsed', () => {
    expect(
      shouldCreateCheckpoint({
        ...base,
        mode: 'auto',
        msSinceLastCheckpoint: CHECKPOINT_MIN_INTERVAL_MS,
      }),
    ).toBe(true);
  });

  it('does not checkpoint auto before interval even for large edits', () => {
    expect(
      shouldCreateCheckpoint({
        ...base,
        mode: 'auto',
        msSinceLastCheckpoint: CHECKPOINT_MIN_INTERVAL_MS - 1,
      }),
    ).toBe(false);
  });

  it('does not checkpoint auto for recent edits', () => {
    expect(
      shouldCreateCheckpoint({
        ...base,
        mode: 'auto',
        msSinceLastCheckpoint: 1_000,
      }),
    ).toBe(false);
  });

  it('respects a custom minIntervalMs', () => {
    expect(
      shouldCreateCheckpoint({
        ...base,
        mode: 'auto',
        msSinceLastCheckpoint: 5_000,
        minIntervalMs: 5_000,
      }),
    ).toBe(true);
    expect(
      shouldCreateCheckpoint({
        ...base,
        mode: 'auto',
        msSinceLastCheckpoint: 4_999,
        minIntervalMs: 5_000,
      }),
    ).toBe(false);
  });
});
