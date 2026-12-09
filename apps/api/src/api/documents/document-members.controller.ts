import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Delete,
  Body,
  UseGuards,
  UseInterceptors,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { DocumentMembersUseCases } from '@/app/document/collaboration/document-members.use-cases';
import { CreateDocumentMemberDto } from './dto/create-document-member.dto';
import { UpdateDocumentMemberDto } from './dto/update-document-member.dto';
import { DocumentMemberResponseDto } from './dto/document-member-response.dto';
import { JwtAuthGuard } from '@/infra/auth/jwt-auth.guard';
import { TransformTo, TransformInterceptor } from '@/api/common/interceptors/transform.interceptor';
import { PoliciesGuard } from '@/infra/security/policies.guard';
import { CheckPolicies } from '@/infra/security/policies.decorator';
import { Action } from '@/app/common/security/ability.factory';
import { Document } from '@/domain/entities/document.entity';
import { UserRole } from '@/domain/enums/user-role';
import { toMemberResponse } from './document-http.helpers';

@ApiTags('Documents')
@Controller('documents')
@UseGuards(JwtAuthGuard, PoliciesGuard)
@ApiBearerAuth()
@UseInterceptors(TransformInterceptor)
export class DocumentMembersController {
  constructor(private readonly documentMembers: DocumentMembersUseCases) {}

  @Get(':id/members')
  @CheckPolicies({ action: Action.READ, subject: Document })
  @TransformTo(DocumentMemberResponseDto)
  @ApiOperation({
    summary: 'List document members',
    operationId: 'getDocumentMembers',
  })
  @ApiResponse({ status: 200, type: [DocumentMemberResponseDto] })
  async listMembers(@Param('id') id: string): Promise<Record<string, unknown>[]> {
    const members = await this.documentMembers.listMembers(id);
    return members.map(toMemberResponse);
  }

  @Post(':id/members')
  @CheckPolicies({ action: Action.MANAGE, subject: Document })
  @TransformTo(DocumentMemberResponseDto)
  @ApiOperation({
    summary: 'Add a document member',
    operationId: 'addDocumentMember',
  })
  @ApiResponse({ status: 201, type: DocumentMemberResponseDto })
  async addMember(
    @Param('id') id: string,
    @Body() dto: CreateDocumentMemberDto,
  ): Promise<Record<string, unknown>> {
    const { userEmail, role } = dto;
    const member = await this.documentMembers.addMember(id, userEmail, role ?? UserRole.VIEWER);
    return toMemberResponse(member);
  }

  @Patch(':id/members/:memberId')
  @CheckPolicies({ action: Action.MANAGE, subject: Document })
  @TransformTo(DocumentMemberResponseDto)
  @ApiOperation({
    summary: 'Update a document member role',
    operationId: 'updateDocumentMember',
  })
  @ApiResponse({ status: 200, type: DocumentMemberResponseDto })
  async updateMember(
    @Param('id') id: string,
    @Param('memberId') memberId: string,
    @Body() dto: UpdateDocumentMemberDto,
  ): Promise<Record<string, unknown>> {
    const { role } = dto;
    const member = await this.documentMembers.updateMemberRole(id, memberId, role);
    return toMemberResponse(member);
  }

  @Delete(':id/members/:memberId')
  @CheckPolicies({ action: Action.MANAGE, subject: Document })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Remove a document member',
    operationId: 'removeDocumentMember',
  })
  async removeMember(@Param('id') id: string, @Param('memberId') memberId: string): Promise<void> {
    await this.documentMembers.removeMember(id, memberId);
  }
}
