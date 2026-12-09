import { Module } from '@nestjs/common';
import { AuthController } from '@/api/auth/auth.controller';
import { ProfileController } from '@/api/profile/profile.controller';
import { AdminController } from '@/api/admin/admin.controller';
import { DocumentsController } from '@/api/documents/documents.controller';
import { DocumentExchangeController } from '@/api/documents/document-exchange.controller';
import { DocumentRevisionsController } from '@/api/documents/document-revisions.controller';
import { DocumentLocksController } from '@/api/documents/document-locks.controller';
import { DocumentEventsController } from '@/api/documents/document-events.controller';
import { DocumentMembersController } from '@/api/documents/document-members.controller';
import { DocumentPublicShareController } from '@/api/documents/document-public-share.controller';
import { DocumentCodexController } from '@/api/documents/document-codex.controller';
import { PublicDocumentsController } from '@/api/documents/public-documents.controller';
import { GoogleIntegrationsController } from '@/api/integrations/google/google-integrations.controller';
import { AuthUseCasesModule } from '@/app/auth/auth-use-cases.module';
import { DocumentUseCasesModule } from '@/app/document/document-use-cases.module';
import { DocumentExchangeModule } from '@/app/document-exchange/document-exchange.module';
import { ProfileUseCasesModule } from '@/app/profile/profile-use-cases.module';
import { AdminUseCasesModule } from '@/app/admin/admin-use-cases.module';
import { GoogleDocsUseCasesModule } from '@/app/integrations/google-docs/google-docs-use-cases.module';
import { TestFixturesModule } from '@/api/test-fixtures/test-fixtures.module';
@Module({
  imports: [
    AuthUseCasesModule,
    DocumentUseCasesModule,
    DocumentExchangeModule,
    ProfileUseCasesModule,
    AdminUseCasesModule,
    GoogleDocsUseCasesModule,
    TestFixturesModule,
  ],
  controllers: [
    AuthController,
    ProfileController,
    AdminController,
    DocumentsController,
    DocumentExchangeController,
    DocumentRevisionsController,
    DocumentLocksController,
    DocumentEventsController,
    DocumentMembersController,
    DocumentPublicShareController,
    DocumentCodexController,
    PublicDocumentsController,
    GoogleIntegrationsController,
  ],
})
export class ApiModule {}
