import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiExcludeController, ApiTags } from '@nestjs/swagger';
import type { LoadFixturesResult } from 'ts-shared';
import { LoadFixturesDto } from './dto/load-fixtures.dto';
import { TestFixturesEnabledGuard } from './test-fixtures-enabled.guard';
import { TestFixturesService } from './test-fixtures.service';

@ApiTags('test-fixtures')
@ApiExcludeController()
@UseGuards(TestFixturesEnabledGuard)
@Controller('test/fixtures')
export class TestFixturesController {
  constructor(private readonly fixtures: TestFixturesService) {}

  @Post()
  @HttpCode(200)
  async load(@Body() body: LoadFixturesDto): Promise<LoadFixturesResult> {
    return this.fixtures.load(body);
  }

  @Post('reset')
  @HttpCode(204)
  async reset(): Promise<void> {
    await this.fixtures.reset();
  }
}
