import { Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { IsNumber } from 'class-validator';

/** Persisted / API page break (UTF-16 pos + unused bottom space). */
export class DocumentPageBreakDto {
  @ApiProperty({
    description: 'UTF-16 document position where the next page starts',
  })
  @Expose()
  @IsNumber()
  pos!: number;

  @ApiProperty({
    description: 'Unused space at the bottom of the closed page, in preview px',
  })
  @Expose()
  @IsNumber()
  trailingSpacePx!: number;
}
