import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  ParseUUIDPipe,
  UseGuards,
  UseInterceptors,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { GoogleDocsUseCases } from '@/app/integrations/google-docs/google-docs.use-cases';
import { JwtAuthGuard } from '@/infra/auth/jwt-auth.guard';
import { CurrentUser } from '@/infra/auth/current-user.decorator';
import { CurrentUserPayload } from '@/infra/auth/types/current-user-payload.interface';
import { TransformTo, TransformInterceptor } from '@/api/common/interceptors/transform.interceptor';
import {
  GoogleStatusResponseDto,
  GoogleDocListItemDto,
  GoogleSyncRequestDto,
  GoogleSyncItemResultDto,
} from './dto/google-docs.dto';

@ApiTags('integrations-google')
@Controller('integrations/google')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
@UseInterceptors(TransformInterceptor)
export class GoogleIntegrationsController {
  constructor(private readonly googleDocsUseCases: GoogleDocsUseCases) {}

  @Get('status')
  @TransformTo(GoogleStatusResponseDto)
  @ApiOperation({
    summary: 'Google Drive/Docs link status for the current user',
    operationId: 'getGoogleIntegrationStatus',
  })
  @ApiResponse({ status: 200, type: GoogleStatusResponseDto })
  async status(@CurrentUser() user: CurrentUserPayload): Promise<GoogleStatusResponseDto> {
    return this.googleDocsUseCases.getStatus(user.userId);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Unlink Google Drive/Docs (clears tokens and document links)',
    operationId: 'unlinkGoogleIntegration',
  })
  @ApiResponse({ status: 204 })
  async unlink(@CurrentUser() user: CurrentUserPayload): Promise<void> {
    await this.googleDocsUseCases.unlink(user.userId);
  }

  @Get('docs')
  @TransformTo(GoogleDocListItemDto)
  @ApiOperation({
    summary: 'List Google Docs visible to the linked account',
    operationId: 'listGoogleDocs',
  })
  @ApiResponse({ status: 200, type: [GoogleDocListItemDto] })
  async listDocs(@CurrentUser() user: CurrentUserPayload): Promise<GoogleDocListItemDto[]> {
    return this.googleDocsUseCases.listDocs(user.userId);
  }

  @Post('sync')
  @HttpCode(HttpStatus.OK)
  @TransformTo(GoogleSyncItemResultDto)
  @ApiOperation({
    summary: 'Sync selected Google Docs with Hexabatz documents on demand',
    operationId: 'syncGoogleDocs',
  })
  @ApiResponse({ status: 200, type: [GoogleSyncItemResultDto] })
  async sync(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: GoogleSyncRequestDto,
  ): Promise<GoogleSyncItemResultDto[]> {
    return this.googleDocsUseCases.sync(user.userId, dto.items);
  }

  @Delete('links/by-document/:documentId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Remove the Google Doc link for one Hexabatz document',
    operationId: 'unlinkGoogleDocumentLink',
  })
  @ApiResponse({ status: 204 })
  async unlinkDocumentLink(
    @CurrentUser() user: CurrentUserPayload,
    @Param('documentId', ParseUUIDPipe) documentId: string,
  ): Promise<void> {
    await this.googleDocsUseCases.unlinkDocument(user.userId, documentId);
  }
}
