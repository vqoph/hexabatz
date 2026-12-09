import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  HttpCode,
  HttpStatus,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { AdminUseCases } from '@/app/admin/admin.use-cases';
import { UserResponseDto } from '@/api/auth/dto/auth-response.dto';
import { AdminUserResponseDto } from '@/api/admin/dto/admin-user-response.dto';
import { CreateInvitationDto } from '@/api/admin/dto/create-invitation.dto';
import {
  CreateInvitationResponseDto,
  InvitationResponseDto,
} from '@/api/admin/dto/invitation-response.dto';
import { RegenerateAllThumbnailsResponseDto } from '@/api/admin/dto/regenerate-all-thumbnails-response.dto';
import { JwtAuthGuard } from '@/infra/auth/jwt-auth.guard';
import { SuperAdminGuard } from '@/infra/auth/super-admin.guard';
import { CurrentUser } from '@/infra/auth/current-user.decorator';
import { CurrentUserPayload } from '@/infra/auth/types/current-user-payload.interface';
import { TransformTo, TransformInterceptor } from '@/api/common/interceptors/transform.interceptor';
import { User } from '@/domain/entities/user.entity';

@ApiTags('Admin')
@Controller('admin')
@UseGuards(JwtAuthGuard, SuperAdminGuard)
@ApiBearerAuth()
@UseInterceptors(TransformInterceptor)
export class AdminController {
  constructor(private readonly adminUseCases: AdminUseCases) {}

  @Get('users/pending')
  @TransformTo(UserResponseDto)
  @ApiOperation({
    summary: 'List users pending approval',
    operationId: 'listPendingUsers',
  })
  @ApiResponse({ status: 200, type: [UserResponseDto] })
  async listPending(@CurrentUser() user: CurrentUserPayload): Promise<User[]> {
    return this.adminUseCases.listPendingUsers(user.userId);
  }

  @Get('users')
  @TransformTo(AdminUserResponseDto)
  @ApiOperation({
    summary: 'List all users',
    operationId: 'listUsers',
  })
  @ApiResponse({ status: 200, type: [AdminUserResponseDto] })
  async listUsers(@CurrentUser() user: CurrentUserPayload): Promise<User[]> {
    return this.adminUseCases.listUsers(user.userId);
  }

  @Post('users/:id/approve')
  @HttpCode(HttpStatus.OK)
  @TransformTo(UserResponseDto)
  @ApiOperation({
    summary: 'Approve a pending user',
    operationId: 'approveUser',
  })
  @ApiResponse({ status: 200, type: UserResponseDto })
  async approve(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string): Promise<User> {
    return this.adminUseCases.approveUser(user.userId, id);
  }

  @Post('users/:id/revoke-approval')
  @HttpCode(HttpStatus.OK)
  @TransformTo(AdminUserResponseDto)
  @ApiOperation({
    summary: 'Revoke approval for a user (blocks login)',
    operationId: 'revokeUserApproval',
  })
  @ApiResponse({ status: 200, type: AdminUserResponseDto })
  async revokeApproval(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
  ): Promise<User> {
    return this.adminUseCases.revokeUserApproval(user.userId, id);
  }

  @Post('users/:id/reject')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Reject (delete) a pending user',
    operationId: 'rejectUser',
  })
  @ApiResponse({ status: 204 })
  async reject(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string): Promise<void> {
    await this.adminUseCases.rejectUser(user.userId, id);
  }

  @Post('invitations')
  @HttpCode(HttpStatus.CREATED)
  @TransformTo(CreateInvitationResponseDto)
  @ApiOperation({
    summary: 'Create a shareable single-use invitation link',
    operationId: 'createInvitation',
  })
  @ApiResponse({ status: 201, type: CreateInvitationResponseDto })
  async createInvitation(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreateInvitationDto,
  ): Promise<CreateInvitationResponseDto> {
    return this.adminUseCases.createInvitation(user.userId, dto.expiresInDays);
  }

  @Get('invitations')
  @TransformTo(InvitationResponseDto)
  @ApiOperation({
    summary: 'List invitations with derived status',
    operationId: 'listInvitations',
  })
  @ApiResponse({ status: 200, type: [InvitationResponseDto] })
  async listInvitations(@CurrentUser() user: CurrentUserPayload): Promise<InvitationResponseDto[]> {
    return this.adminUseCases.listInvitations(user.userId);
  }

  @Post('invitations/:id/revoke')
  @HttpCode(HttpStatus.OK)
  @TransformTo(InvitationResponseDto)
  @ApiOperation({
    summary: 'Revoke an unused invitation',
    operationId: 'revokeInvitation',
  })
  @ApiResponse({ status: 200, type: InvitationResponseDto })
  async revokeInvitation(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
  ): Promise<InvitationResponseDto> {
    return this.adminUseCases.revokeInvitation(user.userId, id);
  }

  @Post('thumbnails/regenerate-all')
  @HttpCode(HttpStatus.OK)
  @TransformTo(RegenerateAllThumbnailsResponseDto)
  @ApiOperation({
    summary: 'Regenerate all document list thumbnails',
    operationId: 'regenerateAllThumbnails',
  })
  @ApiResponse({ status: 200, type: RegenerateAllThumbnailsResponseDto })
  async regenerateAllThumbnails(
    @CurrentUser() user: CurrentUserPayload,
  ): Promise<RegenerateAllThumbnailsResponseDto> {
    return this.adminUseCases.regenerateAllThumbnails(user.userId);
  }
}
