import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';

export class AdminUserResponseDto {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  @Expose()
  id!: string;

  @ApiProperty({ example: 'user@example.com' })
  @Expose()
  email!: string;

  @ApiPropertyOptional({ example: 'Jane Doe' })
  @Expose()
  name?: string;

  @ApiProperty()
  @Expose()
  isApproved!: boolean;

  @ApiProperty()
  @Expose()
  isSuperAdmin!: boolean;

  @ApiProperty({ type: String, format: 'date-time' })
  @Expose()
  createdAt!: Date;
}
