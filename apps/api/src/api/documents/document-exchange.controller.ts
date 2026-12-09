import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Body,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  Res,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiQuery,
  ApiConsumes,
  ApiBody,
  ApiProduces,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { DocumentExchangeUseCases } from '@/app/document-exchange/document-exchange.use-cases';
import { AuthUseCases } from '@/app/auth/auth.use-cases';
import { JwtAuthGuard } from '@/infra/auth/jwt-auth.guard';
import { CurrentUser } from '@/infra/auth/current-user.decorator';
import { CurrentUserPayload } from '@/infra/auth/types/current-user-payload.interface';
import { TransformTo, TransformInterceptor } from '@/api/common/interceptors/transform.interceptor';
import { SetAccessCookie } from '@/api/common/decorators/auth-cookies.decorator';
import { PoliciesGuard } from '@/infra/security/policies.guard';
import { CheckPolicies } from '@/infra/security/policies.decorator';
import { Action } from '@/app/common/security/ability.factory';
import { Document } from '@/domain/entities/document.entity';
import { CreateDocumentResponseDto } from './dto/create-document-response.dto';
import { ExportDocumentQueryDto } from './dto/export-document-query.dto';
import { ImportDocumentQueryDto } from './dto/import-document.dto';
import { toDocumentResponse } from './document-http.helpers';

type UploadedImportFile = {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
};

@ApiTags('Documents')
@Controller('documents')
@UseGuards(JwtAuthGuard, PoliciesGuard)
@ApiBearerAuth()
@UseInterceptors(TransformInterceptor)
export class DocumentExchangeController {
  constructor(
    private readonly documentExchange: DocumentExchangeUseCases,
    private readonly authUseCases: AuthUseCases,
  ) {}

  @Get(':id/export')
  @CheckPolicies({ action: Action.READ, subject: Document })
  @ApiOperation({
    summary: 'Export a document to an external format',
    description:
      'Converts the document (body + notes) via the exchange IR into the requested format. ' +
      'Supported: docx, odt, rtf, md, pdf, epub.',
    operationId: 'exportDocument',
  })
  @ApiQuery({
    name: 'format',
    required: true,
    enum: ['docx', 'odt', 'rtf', 'md', 'pdf', 'epub'],
  })
  @ApiProduces(
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.oasis.opendocument.text',
    'application/rtf',
    'text/markdown',
    'application/pdf',
    'application/epub+zip',
  )
  @ApiResponse({ status: 200, description: 'Exported file bytes' })
  @ApiResponse({ status: 400, description: 'Invalid or missing format' })
  @ApiResponse({ status: 404, description: 'Document not found' })
  async export(
    @Param('id') id: string,
    @Query() query: ExportDocumentQueryDto,
    @Res() res: Response,
  ): Promise<void> {
    const format = this.documentExchange.parseExportFormat(query.format);
    const result = await this.documentExchange.export(id, format);
    res.setHeader('Content-Type', result.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${result.filename.replace(/"/g, '')}"`,
    );
    res.status(200).send(Buffer.from(result.bytes));
  }

  @Post('import')
  @HttpCode(HttpStatus.CREATED)
  @SetAccessCookie()
  @TransformTo(CreateDocumentResponseDto)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 25 * 1024 * 1024 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: 'Import a file as a new document',
    description:
      'Accepts docx, odt, rtf, or md. Creates a new owned document from body + notes. ' +
      'pdf and epub are export-only and rejected with 415.',
    operationId: 'importDocument',
  })
  @ApiQuery({
    name: 'format',
    required: true,
    enum: ['docx', 'odt', 'rtf', 'md', 'pdf', 'epub'],
    description: 'Bidirectional formats only; pdf/epub return 415',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary', description: 'Document file to import' },
        title: {
          type: 'string',
          description: 'Optional title override (also accepted as query)',
          maxLength: 255,
        },
      },
    },
  })
  @ApiResponse({ status: 201, type: CreateDocumentResponseDto })
  @ApiResponse({ status: 400, description: 'Missing file or invalid format' })
  @ApiResponse({
    status: 415,
    description: 'Format does not support import (pdf, epub)',
  })
  async import(
    @CurrentUser() user: CurrentUserPayload,
    @Query() query: ImportDocumentQueryDto,
    @UploadedFile() file: UploadedImportFile | undefined,
    @Body() body: { title?: string },
  ): Promise<{ document: Record<string, unknown>; accessToken: string }> {
    if (!file?.buffer?.length) {
      throw new BadRequestException('file is required (multipart field "file")');
    }

    const format = this.documentExchange.parseImportFormat(query.format);
    const title = body?.title?.trim() || query.title?.trim() || undefined;

    const { userId, email, jti } = user;
    const {
      document,
      body: createdBody,
      notes,
    } = await this.documentExchange.import({
      userId,
      format,
      bytes: new Uint8Array(file.buffer),
      ...(title ? { title } : {}),
    });

    const accessToken = await this.authUseCases.refreshAccessToken(userId, email, jti);
    return {
      document: toDocumentResponse(document, createdBody, notes),
      accessToken,
    };
  }
}
