import { Controller, Get, Post, Param, Delete, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { DocumentPublicShareUseCases } from '@/app/document/collaboration/document-public-share.use-cases';
import { PublicShareStatusDto } from './dto/public-share.dto';
import { JwtAuthGuard } from '@/infra/auth/jwt-auth.guard';
import { TransformTo, TransformInterceptor } from '@/api/common/interceptors/transform.interceptor';
import { PoliciesGuard } from '@/infra/security/policies.guard';
import { CheckPolicies } from '@/infra/security/policies.decorator';
import { Action } from '@/app/common/security/ability.factory';
import { Document } from '@/domain/entities/document.entity';

@ApiTags('Documents')
@Controller('documents')
@UseGuards(JwtAuthGuard, PoliciesGuard)
@ApiBearerAuth()
@UseInterceptors(TransformInterceptor)
export class DocumentPublicShareController {
  constructor(private readonly documentPublicShare: DocumentPublicShareUseCases) {}

  @Get(':id/public-share')
  @CheckPolicies({ action: Action.MANAGE, subject: Document })
  @TransformTo(PublicShareStatusDto)
  @ApiOperation({
    summary: 'Get public share link status',
    operationId: 'getDocumentPublicShare',
  })
  @ApiResponse({ status: 200, type: PublicShareStatusDto })
  async getPublicShare(@Param('id') id: string): Promise<PublicShareStatusDto> {
    return this.documentPublicShare.getStatus(id);
  }

  @Post(':id/public-share')
  @CheckPolicies({ action: Action.MANAGE, subject: Document })
  @TransformTo(PublicShareStatusDto)
  @ApiOperation({
    summary: 'Enable public share link (anyone with the link, read-only)',
    operationId: 'enableDocumentPublicShare',
  })
  @ApiResponse({ status: 201, type: PublicShareStatusDto })
  async enablePublicShare(@Param('id') id: string): Promise<PublicShareStatusDto> {
    return this.documentPublicShare.enable(id);
  }

  @Delete(':id/public-share')
  @CheckPolicies({ action: Action.MANAGE, subject: Document })
  @TransformTo(PublicShareStatusDto)
  @ApiOperation({
    summary: 'Disable public share link (token kept; URL stops working)',
    operationId: 'disableDocumentPublicShare',
  })
  @ApiResponse({ status: 200, type: PublicShareStatusDto })
  async disablePublicShare(@Param('id') id: string): Promise<PublicShareStatusDto> {
    return this.documentPublicShare.disable(id);
  }

  @Post(':id/public-share/rotate')
  @CheckPolicies({ action: Action.MANAGE, subject: Document })
  @TransformTo(PublicShareStatusDto)
  @ApiOperation({
    summary: 'Rotate public share token (invalidates the previous URL)',
    operationId: 'rotateDocumentPublicShare',
  })
  @ApiResponse({ status: 201, type: PublicShareStatusDto })
  async rotatePublicShare(@Param('id') id: string): Promise<PublicShareStatusDto> {
    return this.documentPublicShare.rotate(id);
  }
}
