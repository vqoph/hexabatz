import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import { GoogleSyncDirection } from '@/domain/enums/google-sync-direction';

export class GoogleStatusResponseDto {
  @ApiProperty({ example: true })
  @Expose()
  linked!: boolean;

  @ApiPropertyOptional({ example: 'user@example.com' })
  @Expose()
  email?: string;
}

export class GoogleDocListItemDto {
  @ApiProperty({ description: 'Google Drive file id' })
  @Expose()
  id!: string;

  @ApiProperty()
  @Expose()
  name!: string;

  @ApiProperty({ description: 'ISO-8601 modified time from Google' })
  @Expose()
  modifiedTime!: string;

  @ApiPropertyOptional({
    description: 'Linked Hexabatz document id when already synced',
  })
  @Expose()
  linkedDocumentId?: string;

  @ApiPropertyOptional({
    enum: GoogleSyncDirection,
    description: 'Last sync direction for this link (defaults to newest)',
  })
  @Expose()
  direction?: GoogleSyncDirection;
}

export class GoogleSyncItemDto {
  @ApiProperty({ description: 'Google Drive file id' })
  @IsString()
  googleFileId!: string;

  @ApiPropertyOptional({
    enum: GoogleSyncDirection,
    default: GoogleSyncDirection.NEWEST,
  })
  @IsOptional()
  @IsEnum(GoogleSyncDirection)
  direction?: GoogleSyncDirection;

  @ApiPropertyOptional({
    description: 'Existing Hexabatz document id (required for app_to_google without a prior link)',
  })
  @IsOptional()
  @IsUUID()
  documentId?: string;
}

export class GoogleSyncRequestDto {
  @ApiProperty({ type: [GoogleSyncItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => GoogleSyncItemDto)
  items!: GoogleSyncItemDto[];
}

export class GoogleSyncItemResultDto {
  @ApiProperty()
  @Expose()
  googleFileId!: string;

  @ApiProperty()
  @Expose()
  documentId!: string;

  @ApiProperty({ enum: GoogleSyncDirection })
  @Expose()
  direction!: GoogleSyncDirection;

  @ApiProperty({ enum: ['imported', 'exported', 'noop', 'created'] })
  @Expose()
  action!: 'imported' | 'exported' | 'noop' | 'created';

  @ApiProperty()
  @Expose()
  title!: string;
}
