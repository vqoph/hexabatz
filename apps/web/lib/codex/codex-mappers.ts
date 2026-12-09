import type { CodexFile } from 'ts-shared';
import { EMPTY_CODEX_FILE, normalizeCodexFileTags } from 'ts-shared';
import type { DocumentCodexDto } from '@/store/api/generated';

export function codexFromDto(dto?: DocumentCodexDto | null): CodexFile {
  if (!dto?.cards || !dto.relations) {
    return { ...EMPTY_CODEX_FILE };
  }
  return normalizeCodexFileTags({ cards: dto.cards, relations: dto.relations });
}

export function codexToDto(codex: CodexFile): DocumentCodexDto {
  const normalized = normalizeCodexFileTags(codex);
  return {
    cards: normalized.cards,
    relations: normalized.relations,
  };
}

export function createCodexCardId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `codex-${Date.now().toString(36)}`;
}
