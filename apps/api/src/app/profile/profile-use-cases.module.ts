import { Module } from '@nestjs/common';
import { InfraModule } from '@/infra/infra.module';
import { InfraAuthModule } from '@/infra/auth/auth.module';
import { ProfileUseCases } from './profile.use-cases';

@Module({
  imports: [InfraModule, InfraAuthModule],
  providers: [ProfileUseCases],
  exports: [ProfileUseCases],
})
export class ProfileUseCasesModule {}
