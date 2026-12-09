import { Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class OutlineHeadingDto {
  @Expose()
  @ApiProperty({ enum: ['heading', 'section'] })
  type!: 'heading' | 'section';

  @Expose()
  level!: number;

  @Expose()
  title!: string;

  @Expose()
  line!: number;
}

export class DocumentOutlineResponseDto {
  @Expose()
  headings!: OutlineHeadingDto[];
}
