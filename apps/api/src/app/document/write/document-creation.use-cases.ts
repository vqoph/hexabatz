import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { normalizeBibliography, resolveDocumentTypographyId } from 'ts-shared';
import { DocumentMember } from '@/domain/entities/document-member.entity';
import { UserRole } from '@/domain/enums/user-role';
import { UserRepositoryPort } from '@/app/user/ports/user.repository.port';
import { DocumentRepositoryPort } from '../ports/document.repository.port';
import { DocumentMemberRepositoryPort } from '../ports/document-member.repository.port';
import { DocumentFileStorePort } from '../ports/document-file-store.port';
import { DocumentPaginationUseCases } from '../pagination/document-pagination.use-cases';
import { DocumentEventsPublisher } from '../collaboration/document-events.publisher';
import { normalizeCodexFile, validateCodex } from '../codex/codex.support';
import { emptyCodexFile } from '../codex/codex.types';
import { buildDocumentMeta } from './document-meta.helpers';
import { notesSearchText } from './document-notes.helpers';
import {
  buildBodyExcerpt,
  sanitizeEditorAddons,
  sanitizePageLayout,
} from './document-sanitize.helpers';
import type { CreateOwnedDocumentInput, DocumentWithBody } from '../types/document.types';

@Injectable()
export class DocumentCreationUseCases {
  constructor(
    private readonly documentRepository: DocumentRepositoryPort,
    private readonly documentMemberRepository: DocumentMemberRepositoryPort,
    private readonly fileStore: DocumentFileStorePort,
    private readonly userRepository: UserRepositoryPort,
    private readonly pagination: DocumentPaginationUseCases,
    private readonly events: DocumentEventsPublisher,
  ) {}

  async createOwned(userId: string, data: CreateOwnedDocumentInput): Promise<DocumentWithBody> {
    const { title, author, language, body, notes } = data;
    const user = await this.userRepository.findById(userId);
    if (!user) throw new NotFoundException('User not found');

    const id = randomUUID();
    const typography = resolveDocumentTypographyId(data.typography);
    const documentType = data.documentType ?? 'publication';
    const pageLayout = sanitizePageLayout(data.pageLayout);
    const editorAddons = sanitizeEditorAddons(data.editorAddons);
    const { pageCount, breaks } = this.pagination.recomputePagination(body, pageLayout, typography);
    const biblio = normalizeBibliography(data.biblio ?? []);
    const codex = normalizeCodexFile(data.codex ?? emptyCodexFile());
    validateCodex(documentType, codex);

    const document = await this.documentRepository.create(user, {
      id,
      title,
      path: this.fileStore.relativePathFor(id),
      author,
      language,
      typography,
      documentType,
      pageLayout,
      editorAddons,
      pageCount,
      pageBreaks: breaks,
      bodyExcerpt: buildBodyExcerpt(body),
      revision: 1,
    });

    await this.fileStore.write(id, body, buildDocumentMeta(document));
    await this.fileStore.writeNotes(id, notes);
    await this.fileStore.writeBiblio(id, biblio);
    await this.fileStore.writeCodex(id, codex);

    const member = new DocumentMember();
    member.document = document;
    member.user = user;
    member.role = UserRole.OWNER;
    await this.documentMemberRepository.create(member);

    await this.documentRepository.refreshSearchVector(id, notesSearchText(notes));
    await this.pagination.maybeRegenerateListThumbnail(document, body, breaks);

    this.events.publishCreated(document, userId);
    return { document, body, notes, biblio, codex };
  }
}
