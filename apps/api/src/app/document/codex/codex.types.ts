import type { CodexFile } from 'ts-shared';

export type { CodexFile, CodexCard, CodexRelation } from 'ts-shared';

export function emptyCodexFile(): CodexFile {
  return { cards: [], relations: [] };
}
