import { randomBytes } from 'node:crypto';
import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Document } from '@/domain/entities/document.entity';
import { DocumentRepositoryPort } from '../ports/document.repository.port';
import { DocumentFileStorePort } from '../ports/document-file-store.port';
import type { DocumentBibliography, DocumentNoteRecord } from 'ts-shared';

export type PublicShareStatus = {
  enabled: boolean;
  token: string | null;
  url: string | null;
};

export type PublicDocumentPayload = {
  title: string;
  author?: string;
  language: string;
  typography: string;
  documentType: string;
  pageLayout: Document['pageLayout'];
  pageCount: number;
  pageBreaks: Document['pageBreaks'];
  body: string;
  notes: DocumentNoteRecord[];
  biblio: DocumentBibliography;
  updatedAt: Date;
};

@Injectable()
export class DocumentPublicShareUseCases {
  constructor(
    private readonly documentRepository: DocumentRepositoryPort,
    private readonly fileStore: DocumentFileStorePort,
    private readonly configService: ConfigService,
  ) {}

  async getStatus(documentId: string): Promise<PublicShareStatus> {
    const document = await this.requireDocument(documentId);
    return this.toStatus(document);
  }

  async enable(documentId: string): Promise<PublicShareStatus> {
    const document = await this.requireDocument(documentId);
    if (!document.publicShareToken) {
      document.publicShareToken = this.newToken();
    }
    document.publicShareEnabled = true;
    await this.documentRepository.save(document);
    return this.toStatus(document);
  }

  async disable(documentId: string): Promise<PublicShareStatus> {
    const document = await this.requireDocument(documentId);
    document.publicShareEnabled = false;
    await this.documentRepository.save(document);
    return this.toStatus(document);
  }

  async rotate(documentId: string): Promise<PublicShareStatus> {
    const document = await this.requireDocument(documentId);
    document.publicShareToken = this.newToken();
    document.publicShareEnabled = true;
    await this.documentRepository.save(document);
    return this.toStatus(document);
  }

  /**
   * Read-only public access. Unknown / disabled tokens → same 404
   * (no existence leak).
   */
  async readPublicByToken(token: string): Promise<PublicDocumentPayload> {
    const document = await this.documentRepository.findByPublicShareToken(token);
    if (!document?.publicShareEnabled || !document.publicShareToken) {
      throw new NotFoundException('Document not found');
    }

    const [body, notes, biblio] = await Promise.all([
      this.fileStore.readContent(document.id),
      this.fileStore.readNotes(document.id),
      this.fileStore.readBiblio(document.id),
    ]);

    return {
      title: document.title,
      author: document.author,
      language: document.language,
      typography: document.typography,
      documentType: document.documentType,
      pageLayout: document.pageLayout,
      pageCount: document.pageCount ?? 1,
      pageBreaks: document.pageBreaks ?? null,
      body,
      notes,
      biblio,
      updatedAt: document.updatedAt,
    };
  }

  async findEnabledDocumentByToken(token: string): Promise<Document> {
    const document = await this.documentRepository.findByPublicShareToken(token);
    if (!document?.publicShareEnabled || !document.publicShareToken) {
      throw new NotFoundException('Document not found');
    }
    return document;
  }

  private async requireDocument(documentId: string): Promise<Document> {
    const document = await this.documentRepository.findById(documentId);
    if (!document) throw new NotFoundException('Document not found');
    return document;
  }

  private newToken(): string {
    return randomBytes(32).toString('base64url');
  }

  private toStatus(document: Document): PublicShareStatus {
    const token = document.publicShareToken ?? null;
    const enabled = document.publicShareEnabled === true && token !== null;
    return {
      enabled,
      token,
      url: enabled && token ? this.buildPublicUrl(token) : null,
    };
  }

  private buildPublicUrl(token: string): string {
    const base = (
      this.configService.get<string>('frontUrls.base') || 'http://localhost:3000'
    ).replace(/\/$/, '');
    return `${base}/p/${token}`;
  }
}
