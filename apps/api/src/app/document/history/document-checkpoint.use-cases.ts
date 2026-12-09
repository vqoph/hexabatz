import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentHistoryStorePort } from '../ports/document-history-store.port';
import {
  CHECKPOINT_MIN_INTERVAL_MS,
  shouldCreateCheckpoint,
  type CheckpointMode,
} from './document-checkpoint-policy';
import {
  buildPlainEnvelope,
  createCheckpointMeta,
  kindFromCheckpointMode,
} from './document-history.helpers';
import type { DocumentCheckpointKind } from '../types/document-history.types';
import type { DocumentContent } from '../types/document.types';

export interface MaybeCreateCheckpointInput {
  documentId: string;
  revision: number;
  userId: string;
  mode: CheckpointMode;
  kindOverride?: DocumentCheckpointKind;
  next: DocumentContent;
  previous: DocumentContent;
}

function hasContentChanged(next: DocumentContent, previous: DocumentContent): boolean {
  return (
    next.body !== previous.body ||
    (['notes', 'biblio', 'codex'] as const).some(
      (key) => JSON.stringify(next[key]) !== JSON.stringify(previous[key]),
    )
  );
}

@Injectable()
export class DocumentCheckpointUseCases {
  constructor(
    private readonly historyStore: DocumentHistoryStorePort,
    private readonly configService: ConfigService,
  ) {}

  /** Archive `next` as a history checkpoint when the policy says so (mode, interval, changes). */
  async maybeCreate({
    documentId,
    revision,
    userId,
    mode,
    kindOverride,
    next,
    previous,
  }: MaybeCreateCheckpointInput): Promise<void> {
    const index = await this.historyStore.readIndex(documentId);
    const last = index.checkpoints[index.checkpoints.length - 1];
    const msSinceLastCheckpoint = last ? Date.now() - Date.parse(last.createdAt) : null;

    const shouldCreate = shouldCreateCheckpoint({
      mode,
      msSinceLastCheckpoint:
        msSinceLastCheckpoint !== null && Number.isFinite(msSinceLastCheckpoint)
          ? msSinceLastCheckpoint
          : null,
      contentChanged: hasContentChanged(next, previous),
      minIntervalMs: this.getMinIntervalMs(),
    });
    if (!shouldCreate) return;

    await this.historyStore.appendCheckpoint(
      documentId,
      createCheckpointMeta({
        revision,
        kind: kindOverride ?? kindFromCheckpointMode(mode),
        contentHash: '',
        byteLength: 0,
        createdByUserId: userId,
        parentCheckpointId: last?.id,
      }),
      buildPlainEnvelope(next.body, next.notes, next.codex, next.biblio),
    );
  }

  private getMinIntervalMs(): number {
    return (
      this.configService.get<number>('document.checkpointMinIntervalMs') ??
      CHECKPOINT_MIN_INTERVAL_MS
    );
  }
}
