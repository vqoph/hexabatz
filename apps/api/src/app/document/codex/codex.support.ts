import { BadRequestException } from '@nestjs/common';
import {
  canDocumentHaveCodex,
  normalizeCodexFileTags,
  type CodexCard,
  type CodexFile,
  type DocumentType,
} from 'ts-shared';
import { emptyCodexFile } from './codex.types';

/** Canonical ISO when parseable; leave unreadable strings unchanged. */
function canonicalizeCodexDate(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toISOString();
}

function canonicalizeCardDates(card: CodexCard): CodexCard {
  return {
    ...card,
    createdAt: canonicalizeCodexDate(card.createdAt),
    updatedAt: canonicalizeCodexDate(card.updatedAt),
  };
}

export function normalizeCodexFile(raw: CodexFile | undefined | null): CodexFile {
  if (
    raw === undefined ||
    raw === null ||
    !Array.isArray(raw.cards) ||
    !Array.isArray(raw.relations)
  ) {
    return emptyCodexFile();
  }
  const normalized = normalizeCodexFileTags({
    cards: raw.cards,
    relations: raw.relations,
  });
  return {
    cards: normalized.cards.map(canonicalizeCardDates),
    relations: normalized.relations,
  };
}

export function pruneCodexForDocumentType(documentType: DocumentType, codex: CodexFile): CodexFile {
  if (!canDocumentHaveCodex(documentType)) {
    return emptyCodexFile();
  }
  return codex;
}

export function validateCodex(documentType: DocumentType, codex: CodexFile): void {
  if (!canDocumentHaveCodex(documentType)) {
    const hasData = codex.cards.length > 0 || codex.relations.length > 0;
    if (hasData) {
      throw new BadRequestException(`Documents of type '${documentType}' cannot have a Codex`);
    }
    return;
  }

  const cardIds = new Set(codex.cards.map((c) => c.id));
  for (const rel of codex.relations) {
    if (!cardIds.has(rel.sourceId) || !cardIds.has(rel.targetId)) {
      throw new BadRequestException('Codex relation references unknown card id');
    }
  }
}
