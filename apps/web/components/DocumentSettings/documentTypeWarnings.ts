import {
  canDocumentHaveHeadings,
  canDocumentHaveLinks,
  canDocumentHaveBlockquotes,
  canDocumentHaveChapters,
  canDocumentHaveCodex,
  canDocumentHaveNotes,
  type DocumentType,
} from 'ts-shared';
import type { DocumentSettingsContentWarnings } from './types';

export function computeDocumentTypeWarnings(
  documentType: DocumentType,
  contentWarnings?: DocumentSettingsContentWarnings,
): string[] {
  if (!contentWarnings) return [];
  const warnings: string[] = [];

  if (!canDocumentHaveHeadings(documentType) && contentWarnings.hasHeadings) {
    warnings.push('This document contains headings which are not supported in poem type');
  }
  if (!canDocumentHaveLinks(documentType) && contentWarnings.hasLinks) {
    warnings.push('This document contains links which are not supported in poem type');
  }
  if (!canDocumentHaveBlockquotes(documentType) && contentWarnings.hasBlockquotes) {
    warnings.push('This document contains blockquotes which are not supported in poem type');
  }
  if (!canDocumentHaveChapters(documentType) && contentWarnings.hasChapters) {
    warnings.push('Chapter markers will be hidden in this type (plain and poem)');
  }
  if (!canDocumentHaveNotes(documentType) && contentWarnings.hasNotes) {
    warnings.push('Existing notes will be removed when switching to plain type');
  }
  if (!canDocumentHaveCodex(documentType) && contentWarnings.hasCodex) {
    warnings.push('Codex cards will be removed when leaving publication type');
  }

  return warnings;
}
