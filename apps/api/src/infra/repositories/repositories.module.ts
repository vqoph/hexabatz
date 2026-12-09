import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { User } from '@/domain/entities/user.entity';
import { Session } from '@/domain/entities/session.entity';
import { Document } from '@/domain/entities/document.entity';
import { DocumentMember } from '@/domain/entities/document-member.entity';
import { DocumentCheckpoint } from '@/domain/entities/document-checkpoint.entity';
import { GoogleDocumentLink } from '@/domain/entities/google-document-link.entity';
import { FixtureRegistry } from '@/domain/entities/fixture-registry.entity';
import { Invitation } from '@/domain/entities/invitation.entity';
import { DocumentRepositoryPort } from '@/app/document/ports/document.repository.port';
import { DocumentRepository } from './document.repository';
import { DocumentMemberRepositoryPort } from '@/app/document/ports/document-member.repository.port';
import { DocumentMemberRepository } from './document-member.repository';
import { DocumentCheckpointRepositoryPort } from '@/app/document/ports/document-checkpoint.repository.port';
import { DocumentCheckpointRepository } from './document-checkpoint.repository';
import { DocumentFileStorePort } from '@/app/document/ports/document-file-store.port';
import { DocumentHistoryStorePort } from '@/app/document/ports/document-history-store.port';
import { S3DocumentFileStore } from '@/infra/object-storage/s3-document-file-store';
import { S3DocumentHistoryStore } from '@/infra/object-storage/s3-document-history-store';
import { ThumbnailStorePort } from '@/app/document/ports/thumbnail-store.port';
import { S3ThumbnailStore } from '@/infra/object-storage/s3-thumbnail-store';
import { s3ClientProvider } from '@/infra/object-storage/s3-client.provider';
import { UserRepositoryPort } from '@/app/user/ports/user.repository.port';
import { UserRepository } from './user.repository';
import { SessionRepositoryPort } from '@/app/session/ports/session.repository.port';
import { SessionRepository } from './session.repository';
import { GoogleDocumentLinkRepositoryPort } from '@/app/integrations/google-docs/ports/google-document-link.repository.port';
import { GoogleDocumentLinkRepository } from './google-document-link.repository';
import { InvitationRepositoryPort } from '@/app/invitation/ports/invitation.repository.port';
import { InvitationRepository } from './invitation.repository';

const entities = [
  User,
  Session,
  Document,
  DocumentMember,
  DocumentCheckpoint,
  GoogleDocumentLink,
  FixtureRegistry,
  Invitation,
];

@Module({
  imports: [ConfigModule, MikroOrmModule.forFeature(entities)],
  providers: [
    s3ClientProvider,
    DocumentRepository,
    { provide: DocumentRepositoryPort, useClass: DocumentRepository },
    DocumentMemberRepository,
    {
      provide: DocumentMemberRepositoryPort,
      useClass: DocumentMemberRepository,
    },
    DocumentCheckpointRepository,
    {
      provide: DocumentCheckpointRepositoryPort,
      useClass: DocumentCheckpointRepository,
    },
    S3DocumentFileStore,
    { provide: DocumentFileStorePort, useClass: S3DocumentFileStore },
    S3DocumentHistoryStore,
    { provide: DocumentHistoryStorePort, useClass: S3DocumentHistoryStore },
    S3ThumbnailStore,
    { provide: ThumbnailStorePort, useClass: S3ThumbnailStore },
    UserRepository,
    { provide: UserRepositoryPort, useClass: UserRepository },
    SessionRepository,
    { provide: SessionRepositoryPort, useClass: SessionRepository },
    GoogleDocumentLinkRepository,
    {
      provide: GoogleDocumentLinkRepositoryPort,
      useClass: GoogleDocumentLinkRepository,
    },
    InvitationRepository,
    { provide: InvitationRepositoryPort, useClass: InvitationRepository },
  ],
  exports: [
    DocumentRepositoryPort,
    DocumentMemberRepositoryPort,
    DocumentCheckpointRepositoryPort,
    DocumentFileStorePort,
    DocumentHistoryStorePort,
    ThumbnailStorePort,
    UserRepositoryPort,
    SessionRepositoryPort,
    GoogleDocumentLinkRepositoryPort,
    InvitationRepositoryPort,
  ],
})
export class RepositoriesModule {}
