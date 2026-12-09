import { Module, Global } from '@nestjs/common';
import { AbilityFactory } from '@/app/common/security/ability.factory';
import { AccessControlPort } from '@/app/common/security/access-control.port';
import { AccessControlService } from '@/app/common/security/access-control.service';
import { RepositoriesModule } from '@/infra/repositories/repositories.module';
import { PoliciesGuard } from './policies.guard';
import { DocumentAccessGuard } from './document-access.guard';

@Global()
@Module({
  imports: [RepositoriesModule],
  providers: [
    AbilityFactory,
    {
      provide: AccessControlPort,
      useClass: AccessControlService,
    },
    PoliciesGuard,
    DocumentAccessGuard,
  ],
  // Re-export repos so request-scoped guard resolution in ApiModule can
  // inject DocumentMemberRepositoryPort for JWT membership fallback.
  exports: [
    AccessControlPort,
    AbilityFactory,
    PoliciesGuard,
    DocumentAccessGuard,
    RepositoriesModule,
  ],
})
export class SecurityModule {}
