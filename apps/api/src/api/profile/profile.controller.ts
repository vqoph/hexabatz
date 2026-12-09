import {
  Controller,
  Get,
  Patch,
  Body,
  HttpCode,
  HttpStatus,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { ProfileUseCases } from '@/app/profile/profile.use-cases';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UserResponseDto } from '@/api/auth/dto/auth-response.dto';
import { JwtAuthGuard } from '@/infra/auth/jwt-auth.guard';
import { CurrentUser } from '@/infra/auth/current-user.decorator';
import { CurrentUserPayload } from '@/infra/auth/types/current-user-payload.interface';
import { TransformTo, TransformInterceptor } from '@/api/common/interceptors/transform.interceptor';
import { User } from '@/domain/entities/user.entity';

@ApiTags('Profile')
@Controller('profile')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
@UseInterceptors(TransformInterceptor)
export class ProfileController {
  constructor(private readonly profileUseCases: ProfileUseCases) {}

  @Get('me')
  @TransformTo(UserResponseDto)
  @ApiOperation({
    summary: 'Get current user profile',
    operationId: 'getProfile',
  })
  @ApiResponse({ status: 200, type: UserResponseDto })
  async getMe(@CurrentUser() user: CurrentUserPayload): Promise<User> {
    const { userId } = user;
    return this.profileUseCases.getMe(userId);
  }

  @Patch()
  @HttpCode(HttpStatus.OK)
  @TransformTo(UserResponseDto)
  @ApiOperation({
    summary: 'Update current user profile',
    operationId: 'updateProfile',
  })
  @ApiResponse({ status: 200, type: UserResponseDto })
  async updateProfile(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: UpdateProfileDto,
  ): Promise<User> {
    const { userId } = user;
    return this.profileUseCases.updateProfile(userId, dto);
  }
}
