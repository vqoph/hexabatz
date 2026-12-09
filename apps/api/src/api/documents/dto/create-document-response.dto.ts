import { Expose, Type } from 'class-transformer';
import { DocumentResponseDto } from './document-response.dto';

export class CreateDocumentResponseDto {
  @Expose()
  @Type(() => DocumentResponseDto)
  document!: DocumentResponseDto;

  @Expose()
  accessToken!: string;
}
