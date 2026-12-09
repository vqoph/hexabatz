import { IsString } from 'class-validator';
import { Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class DocumentNoteDto {
  @ApiProperty()
  @Expose()
  @IsString()
  id!: string;

  @ApiProperty()
  @Expose()
  @IsString()
  body!: string;

  @ApiProperty()
  @Expose()
  @IsString()
  createdAt!: string;

  @ApiProperty()
  @Expose()
  @IsString()
  updatedAt!: string;
}
