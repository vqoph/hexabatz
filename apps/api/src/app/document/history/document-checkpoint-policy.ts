export type CheckpointMode = 'auto' | 'manual' | 'skip';

/**
 * Default minimum time between successive automatic checkpoints while editing.
 * Overridable via `DOCUMENT_CHECKPOINT_MIN_INTERVAL_MS` / Nest config.
 */
export const CHECKPOINT_MIN_INTERVAL_MS = 180_000; // 3 minutes

export interface CheckpointDecisionInput {
  mode: CheckpointMode;
  /** Milliseconds since the previous checkpoint was created. `null` if none. */
  msSinceLastCheckpoint: number | null;
  contentChanged: boolean;
  /**
   * Minimum ms between auto checkpoints. Defaults to
   * {@link CHECKPOINT_MIN_INTERVAL_MS} when omitted.
   */
  minIntervalMs?: number;
}

/**
 * Decide whether a successful PUT should archive a history checkpoint.
 * Pure function — safe to unit test and to reuse on clients later.
 *
 * Auto mode is time-gated only (no char/ops quantity threshold) so editing
 * does not flood the timeline; manual / restore paths still force a checkpoint.
 */
export function shouldCreateCheckpoint(input: CheckpointDecisionInput): boolean {
  if (input.mode === 'skip') return false;
  if (!input.contentChanged) return false;
  if (input.mode === 'manual') return true;

  if (input.msSinceLastCheckpoint === null) return true;

  const minIntervalMs = input.minIntervalMs ?? CHECKPOINT_MIN_INTERVAL_MS;
  return input.msSinceLastCheckpoint >= minIntervalMs;
}
