import { Module } from '@nestjs/common';
import { InfraModule } from '@/infra/infra.module';
import { InfraAuthModule } from '@/infra/auth/auth.module';
import { TestFixturesController } from './test-fixtures.controller';
import { TestFixturesService } from './test-fixtures.service';
import { TestFixturesEnabledGuard } from './test-fixtures-enabled.guard';

@Module({
  imports: [InfraModule, InfraAuthModule],
  controllers: [TestFixturesController],
  providers: [TestFixturesService, TestFixturesEnabledGuard],
})
export class TestFixturesModule {}
