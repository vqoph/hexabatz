import { organizedGridPosition } from '@/lib/codex/codex-organized-layout';

/** Default position for a new card from create actions (FAB). */
export function newCodexCardGridPosition(cardCount: number) {
  return organizedGridPosition(cardCount);
}
