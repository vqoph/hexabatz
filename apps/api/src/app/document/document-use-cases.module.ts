import { Module } from '@nestjs/common';
import { InfraModule } from '@/infra/infra.module';
import { EventsModule } from '@/infra/events/events.module';
import { PreviewModule } from '@/infra/preview/preview.module';
import { DocumentUseCases } from './document.use-cases';
import { DocumentLockUseCases } from './collaboration/document-lock.use-cases';
import { DocumentMembersUseCases } from './collaboration/document-members.use-cases';
import { DocumentPaginationUseCases } from './pagination/document-pagination.use-cases';
import { DocumentHistoryUseCases } from './history/document-history.use-cases';
import { DocumentPublicShareUseCases } from './collaboration/document-public-share.use-cases';
import { DocumentCreationUseCases } from './write/document-creation.use-cases';
import { DocumentConsistencyUseCases } from './write/document-consistency.use-cases';
import { DocumentCheckpointUseCases } from './history/document-checkpoint.use-cases';
import { DocumentEventsPublisher } from './collaboration/document-events.publisher';
import { DocumentCodexUseCases } from './codex/document-codex.use-cases';

@Module({
  imports: [InfraModule, EventsModule, PreviewModule],
  providers: [
    DocumentLockUseCases,
    DocumentMembersUseCases,
    DocumentPaginationUseCases,
    DocumentEventsPublisher,
    DocumentCheckpointUseCases,
    DocumentConsistencyUseCases,
    DocumentCreationUseCases,
    DocumentUseCases,
    DocumentHistoryUseCases,
    DocumentPublicShareUseCases,
    DocumentCodexUseCases,
  ],
  exports: [
    DocumentUseCases,
    DocumentHistoryUseCases,
    DocumentLockUseCases,
    DocumentMembersUseCases,
    DocumentPaginationUseCases,
    DocumentPublicShareUseCases,
    DocumentCodexUseCases,
    // Re-exported so the events controller can inject DocumentEventsStreamPort.
    EventsModule,
  ],
})
export class DocumentUseCasesModule {}
