import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { AuthUseCases } from '@/app/auth/auth.use-cases';
import { DocumentUseCases } from '@/app/document/document.use-cases';
import { DocumentLockUseCases } from '@/app/document/collaboration/document-lock.use-cases';
import { UserRepositoryPort } from '@/app/user/ports/user.repository.port';
import { DocumentMemberRepositoryPort } from '@/app/document/ports/document-member.repository.port';
import { fromExchange, toExchange } from '@/app/document-exchange';
import type { ExchangeNote } from '@/app/document-exchange';
import type { DocumentNoteRecord } from 'ts-shared';
import type { MtDocument } from '@/app/document-exchange/exchange-document';
import { GoogleDocsPort } from './ports/google-docs.port';
import { GoogleDocumentLinkRepositoryPort } from './ports/google-document-link.repository.port';
import { GoogleSyncDirection } from '@/domain/enums/google-sync-direction';
import { GoogleDocumentLink } from '@/domain/entities/google-document-link.entity';
import { UserRole } from '@/domain/enums/user-role';
import { GoogleReauthRequiredException } from './google-reauth-required.exception';

export type GoogleDocListItem = {
  id: string;
  name: string;
  modifiedTime: string;
  linkedDocumentId?: string;
  /** Last sync direction stored for this link (defaults to newest when absent). */
  direction?: GoogleSyncDirection;
};

export type GoogleSyncItemInput = {
  googleFileId: string;
  direction?: GoogleSyncDirection;
  documentId?: string;
};

export type GoogleSyncItemResult = {
  googleFileId: string;
  documentId: string;
  direction: GoogleSyncDirection;
  action: 'imported' | 'exported' | 'noop' | 'created';
  title: string;
};

@Injectable()
export class GoogleDocsUseCases {
  constructor(
    private readonly authUseCases: AuthUseCases,
    private readonly documentUseCases: DocumentUseCases,
    private readonly documentLocks: DocumentLockUseCases,
    private readonly userRepository: UserRepositoryPort,
    private readonly documentMemberRepository: DocumentMemberRepositoryPort,
    private readonly googleDocs: GoogleDocsPort,
    private readonly linkRepository: GoogleDocumentLinkRepositoryPort,
  ) {}

  async getStatus(userId: string): Promise<{ linked: boolean; email?: string }> {
    return this.authUseCases.getGoogleLinkStatus(userId);
  }

  async unlink(userId: string): Promise<void> {
    await this.linkRepository.deleteByUserId(userId);
    await this.authUseCases.unlinkGoogle(userId);
  }

  async unlinkDocument(userId: string, documentId: string): Promise<void> {
    const link = await this.linkRepository.findByDocumentId(documentId);
    if (!link) {
      throw new NotFoundException('No Google link for this document');
    }
    if (link.user.id !== userId) {
      throw new ForbiddenException('This document is linked under another account');
    }
    await this.assertCanEdit(userId, documentId);
    await this.linkRepository.deleteByDocumentIdAndUserId(documentId, userId);
  }

  async listDocs(userId: string): Promise<GoogleDocListItem[]> {
    return this.withGoogleReauthHandling(userId, async () => {
      const refreshToken = await this.authUseCases.getDecryptedGoogleRefreshToken(userId);
      const [files, links] = await Promise.all([
        this.googleDocs.listDocuments(refreshToken),
        this.linkRepository.findByUserId(userId),
      ]);
      const linkByFileId = new Map(
        links.map((l) => [l.googleFileId, { documentId: l.document.id, direction: l.direction }]),
      );

      return files.map((f) => {
        const link = linkByFileId.get(f.id);
        return {
          id: f.id,
          name: f.name,
          modifiedTime: f.modifiedTime.toISOString(),
          linkedDocumentId: link?.documentId,
          direction: link?.direction,
        };
      });
    });
  }

  async sync(userId: string, items: GoogleSyncItemInput[]): Promise<GoogleSyncItemResult[]> {
    if (!items.length) {
      throw new BadRequestException('At least one sync item is required');
    }

    return this.withGoogleReauthHandling(userId, async () => {
      const refreshToken = await this.authUseCases.getDecryptedGoogleRefreshToken(userId);
      const user = await this.userRepository.findById(userId);
      if (!user) throw new NotFoundException('User not found');

      const results: GoogleSyncItemResult[] = [];

      for (const item of items) {
        const direction = item.direction ?? GoogleSyncDirection.NEWEST;
        const result = await this.syncOne(
          userId,
          refreshToken,
          item.googleFileId,
          direction,
          item.documentId,
        );
        results.push(result);
      }

      return results;
    });
  }

  private async withGoogleReauthHandling<T>(userId: string, fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (error) {
      if (error instanceof GoogleReauthRequiredException) {
        await this.authUseCases.invalidateGoogleRefreshToken(userId);
        throw error;
      }
      throw error;
    }
  }

  private async syncOne(
    userId: string,
    refreshToken: string,
    googleFileId: string,
    direction: GoogleSyncDirection,
    documentId?: string,
  ): Promise<GoogleSyncItemResult> {
    const link =
      (await this.linkRepository.findByUserAndGoogleFileId(userId, googleFileId)) ?? null;

    if (documentId && link && link.document.id !== documentId) {
      throw new BadRequestException(
        `Google file ${googleFileId} is already linked to another document`,
      );
    }

    if (documentId && !link) {
      const byDoc = await this.linkRepository.findByDocumentId(documentId);
      if (byDoc && byDoc.googleFileId !== googleFileId) {
        throw new BadRequestException(
          `Document ${documentId} is already linked to another Google file`,
        );
      }
    }

    const targetDocId = link?.document.id ?? documentId;
    // Authorize before any document metadata / body read (incl. NEWEST compare).
    if (targetDocId) {
      await this.assertCanEdit(userId, targetDocId);
    }

    let effective = direction;
    if (direction === GoogleSyncDirection.NEWEST) {
      effective = await this.resolveNewestDirection(refreshToken, googleFileId, targetDocId);
    }

    if (effective === GoogleSyncDirection.GOOGLE_TO_APP) {
      return this.importFromGoogle(userId, refreshToken, googleFileId, direction, link, documentId);
    }

    return this.exportToGoogle(userId, refreshToken, googleFileId, direction, link, documentId);
  }

  private async resolveNewestDirection(
    refreshToken: string,
    googleFileId: string,
    documentId?: string,
  ): Promise<GoogleSyncDirection> {
    if (!documentId) {
      return GoogleSyncDirection.GOOGLE_TO_APP;
    }

    // Registry timestamps only — do not load S3 body for the compare.
    const [meta, document] = await Promise.all([
      this.googleDocs.getMetadata(refreshToken, googleFileId),
      this.documentUseCases.findRegistryById(documentId),
    ]);

    const googleMs = meta.modifiedTime.getTime();
    const appMs =
      document.updatedAt instanceof Date
        ? document.updatedAt.getTime()
        : new Date(document.updatedAt).getTime();

    if (googleMs > appMs) return GoogleSyncDirection.GOOGLE_TO_APP;
    if (appMs > googleMs) return GoogleSyncDirection.APP_TO_GOOGLE;
    // Equal timestamps: prefer Google
    return GoogleSyncDirection.GOOGLE_TO_APP;
  }

  private async importFromGoogle(
    userId: string,
    refreshToken: string,
    googleFileId: string,
    storedDirection: GoogleSyncDirection,
    link: GoogleDocumentLink | null,
    documentId?: string,
  ): Promise<GoogleSyncItemResult> {
    const content = await this.googleDocs.exportDocument(refreshToken, googleFileId);
    const mt = fromExchange(content.document);
    const notes = toDocumentNotes(mt.notes);
    const body = mt.body;
    const title = content.name;

    const targetDocId = link?.document.id ?? documentId;

    if (targetDocId) {
      const { document } = await this.documentUseCases.readRaw(targetDocId);
      await this.documentLocks.acquireLock(targetDocId, userId);
      try {
        await this.documentUseCases.put(targetDocId, {
          title,
          body,
          notes,
          ...documentLayoutFieldsFromMt(mt),
          expectedRevision: document.revision,
          userId,
        });
      } finally {
        await this.documentLocks.releaseLock(targetDocId, userId);
      }
      await this.upsertLink(userId, googleFileId, targetDocId, storedDirection, link);
      return {
        googleFileId,
        documentId: targetDocId,
        direction: storedDirection,
        action: 'imported',
        title,
      };
    }

    const created = await this.documentUseCases.create(userId, {
      title,
      body,
      notes,
      ...documentLayoutFieldsFromMt(mt),
    });
    await this.upsertLink(userId, googleFileId, created.document.id, storedDirection, null);
    return {
      googleFileId,
      documentId: created.document.id,
      direction: storedDirection,
      action: 'created',
      title,
    };
  }

  private async exportToGoogle(
    userId: string,
    refreshToken: string,
    googleFileId: string,
    storedDirection: GoogleSyncDirection,
    link: GoogleDocumentLink | null,
    documentId?: string,
  ): Promise<GoogleSyncItemResult> {
    const targetDocId = link?.document.id ?? documentId;
    if (!targetDocId) {
      throw new BadRequestException('documentId is required for app_to_google when no link exists');
    }

    // findOne loads body + notes (needed for IR); bumps lastOpen.
    const { document, body, notes } = await this.documentUseCases.findOne(targetDocId);
    const exchange = toExchange({
      body,
      notes,
      title: document.title,
      ...(document.author ? { author: document.author } : {}),
      ...(document.language ? { language: document.language } : {}),
      ...(document.typography ? { typography: document.typography } : {}),
      ...(document.pageLayout ? { pageLayout: document.pageLayout } : {}),
      ...(document.editorAddons ? { editorAddons: document.editorAddons } : {}),
      ...(document.documentType ? { documentType: document.documentType } : {}),
    });

    let fileId = googleFileId;
    let action: 'exported' | 'created' = 'exported';

    if (link || (await this.fileExists(refreshToken, fileId))) {
      await this.googleDocs.updateDocumentContent(refreshToken, fileId, exchange);
    } else {
      const created = await this.googleDocs.createDocument(refreshToken, document.title, exchange);
      fileId = created.id;
      action = 'created';
    }

    await this.upsertLink(
      userId,
      fileId,
      targetDocId,
      storedDirection,
      link && link.googleFileId === fileId ? link : null,
    );

    return {
      googleFileId: fileId,
      documentId: targetDocId,
      direction: storedDirection,
      action,
      title: document.title,
    };
  }

  private async fileExists(refreshToken: string, fileId: string): Promise<boolean> {
    try {
      await this.googleDocs.getMetadata(refreshToken, fileId);
      return true;
    } catch {
      return false;
    }
  }

  private async upsertLink(
    userId: string,
    googleFileId: string,
    documentId: string,
    direction: GoogleSyncDirection,
    existing: GoogleDocumentLink | null,
  ): Promise<GoogleDocumentLink> {
    const fullUser = await this.userRepository.findById(userId);
    if (!fullUser) throw new NotFoundException('User not found');

    if (existing && existing.googleFileId === googleFileId) {
      existing.direction = direction;
      existing.lastSyncedAt = new Date();
      return this.linkRepository.save(existing);
    }

    const byFile = await this.linkRepository.findByGoogleFileId(googleFileId);
    if (byFile) {
      if (byFile.user.id !== userId) {
        throw new ForbiddenException('This Google file is linked to another account');
      }
      byFile.direction = direction;
      byFile.lastSyncedAt = new Date();
      return this.linkRepository.save(byFile);
    }

    const document = await this.documentUseCases.findRegistryById(documentId);
    return this.linkRepository.create({
      user: fullUser,
      document,
      googleFileId,
      direction,
      lastSyncedAt: new Date(),
    });
  }

  private async assertCanEdit(userId: string, documentId: string): Promise<void> {
    const member = await this.documentMemberRepository.findByDocumentAndUser(documentId, userId);
    if (!member || (member.role !== UserRole.OWNER && member.role !== UserRole.EDITOR)) {
      throw new ForbiddenException('You need editor access to sync this document');
    }
  }
}

function documentLayoutFieldsFromMt(mt: MtDocument) {
  return {
    ...(mt.language !== undefined ? { language: mt.language } : {}),
    ...(mt.typography !== undefined ? { typography: mt.typography } : {}),
    ...(mt.pageLayout !== undefined ? { pageLayout: mt.pageLayout } : {}),
    ...(mt.editorAddons !== undefined ? { editorAddons: mt.editorAddons } : {}),
    ...(mt.documentType !== undefined ? { documentType: mt.documentType } : {}),
  };
}

function toDocumentNotes(notes: ExchangeNote[]): DocumentNoteRecord[] {
  return notes.map((note) => ({
    id: note.id,
    body: note.body,
    createdAt: note.createdAt ?? '1970-01-01T00:00:00.000Z',
    updatedAt: note.updatedAt ?? '1970-01-01T00:00:00.000Z',
  }));
}
