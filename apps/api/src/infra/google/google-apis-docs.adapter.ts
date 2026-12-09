import { Injectable, BadGatewayException } from '@nestjs/common';
import { google, docs_v1, drive_v3 } from 'googleapis';
import { AuthConfigPort } from '@/app/auth/ports/auth-config.port';
import type { ExchangeDocument } from '@/app/document-exchange';
import {
  GoogleDocsPort,
  GoogleDriveDocMeta,
  GoogleDocContent,
} from '@/app/integrations/google-docs/ports/google-docs.port';
import {
  GoogleReauthRequiredException,
  isGoogleInvalidGrantError,
} from '@/app/integrations/google-docs/google-reauth-required.exception';
import { resolveExportLayout } from '@/infra/document-exchange/export-layout';
import { googleDocumentToExchange } from './google-doc-to-exchange';
import {
  deserializeGoogleDriveDocumentMeta,
  googleDriveStoredMetaFromExchange,
  mergeStoredMetaIntoExchangeMeta,
  serializeGoogleDriveDocumentMeta,
  stripGoogleDriveDocumentMetaKeys,
} from './google-drive-exchange-meta';
import { buildFootnoteFillRequests, buildStructuredWriteRequests } from './google-structured-write';

const DOCS_MIME = 'application/vnd.google-apps.document';

@Injectable()
export class GoogleApisDocsAdapter extends GoogleDocsPort {
  constructor(private readonly authConfig: AuthConfigPort) {
    super();
  }

  async listDocuments(refreshToken: string): Promise<GoogleDriveDocMeta[]> {
    return this.withGoogleAuth(async () => {
      const drive = this.driveClient(refreshToken);
      const files: GoogleDriveDocMeta[] = [];
      let pageToken: string | undefined;

      do {
        const res = await drive.files.list({
          q: `mimeType='${DOCS_MIME}' and trashed=false`,
          fields: 'nextPageToken, files(id, name, modifiedTime)',
          pageSize: 100,
          pageToken,
          orderBy: 'modifiedTime desc',
          spaces: 'drive',
        });
        for (const f of res.data.files ?? []) {
          if (!f.id || !f.name) continue;
          files.push({
            id: f.id,
            name: f.name,
            modifiedTime: parseTime(f.modifiedTime),
          });
        }
        pageToken = res.data.nextPageToken ?? undefined;
      } while (pageToken);

      return files;
    });
  }

  async getMetadata(refreshToken: string, fileId: string): Promise<GoogleDriveDocMeta> {
    return this.withGoogleAuth(async () => {
      const drive = this.driveClient(refreshToken);
      const res = await drive.files.get({
        fileId,
        fields: 'id, name, modifiedTime, mimeType',
      });
      if (!res.data.id || !res.data.name) {
        throw new BadGatewayException('Google Drive file not found');
      }
      return {
        id: res.data.id,
        name: res.data.name,
        modifiedTime: parseTime(res.data.modifiedTime),
      };
    });
  }

  async exportDocument(refreshToken: string, fileId: string): Promise<GoogleDocContent> {
    return this.withGoogleAuth(async () => {
      const meta = await this.getMetadata(refreshToken, fileId);
      const drive = this.driveClient(refreshToken);
      const driveFile = await drive.files.get({
        fileId,
        fields: 'appProperties',
      });
      const docs = this.docsClient(refreshToken);
      const res = await docs.documents.get({
        documentId: fileId,
        fields: 'title,body,footnotes',
      });
      const ir = googleDocumentToExchange(res.data, { title: meta.name });
      const stored = deserializeGoogleDriveDocumentMeta(
        driveFile.data.appProperties as Record<string, string> | undefined,
      );
      const document = {
        ...ir,
        meta: mergeStoredMetaIntoExchangeMeta(ir.meta, stored),
      };
      return {
        id: meta.id,
        name: meta.name,
        modifiedTime: meta.modifiedTime,
        document,
      };
    });
  }

  async createDocument(
    refreshToken: string,
    title: string,
    document: ExchangeDocument,
  ): Promise<GoogleDriveDocMeta> {
    return this.withGoogleAuth(async () => {
      const docs = this.docsClient(refreshToken);
      const created = await docs.documents.create({
        requestBody: { title },
      });
      const documentId = created.data.documentId;
      if (!documentId) {
        throw new BadGatewayException('Failed to create Google Doc');
      }
      await this.writeExchangeDocument(refreshToken, docs, documentId, document);
      return this.getMetadata(refreshToken, documentId);
    });
  }

  async updateDocumentContent(
    refreshToken: string,
    fileId: string,
    document: ExchangeDocument,
  ): Promise<GoogleDriveDocMeta> {
    return this.withGoogleAuth(async () => {
      const docs = this.docsClient(refreshToken);
      const existing = await docs.documents.get({
        documentId: fileId,
        fields: 'body(content(endIndex))',
      });
      const content = existing.data.body?.content ?? [];
      const endIndex = content.length ? (content[content.length - 1]?.endIndex ?? 1) : 1;
      await this.writeExchangeDocument(refreshToken, docs, fileId, document, endIndex);
      return this.getMetadata(refreshToken, fileId);
    });
  }

  private async writeExchangeDocument(
    refreshToken: string,
    docs: docs_v1.Docs,
    documentId: string,
    exchange: ExchangeDocument,
    clearEndIndex?: number,
  ): Promise<void> {
    const layout = resolveExportLayout(exchange.meta);
    const { requests, built } = buildStructuredWriteRequests(exchange, {
      clearEndIndex,
      layout,
    });

    if (requests.length > 0) {
      const res = await docs.documents.batchUpdate({
        documentId,
        requestBody: { requests },
      });

      const fillRequests = buildFootnoteFillRequests(res.data.replies, built.footnotes);
      if (fillRequests.length > 0) {
        await docs.documents.batchUpdate({
          documentId,
          requestBody: { requests: fillRequests },
        });
      }
    }

    await this.writeDriveDocumentMeta(refreshToken, documentId, exchange);
  }

  private async writeDriveDocumentMeta(
    refreshToken: string,
    fileId: string,
    exchange: ExchangeDocument,
  ): Promise<void> {
    const drive = this.driveClient(refreshToken);
    const existing = await drive.files.get({
      fileId,
      fields: 'appProperties',
    });
    const prior = stripGoogleDriveDocumentMetaKeys(
      existing.data.appProperties as Record<string, string> | undefined,
    );
    const metaChunks = serializeGoogleDriveDocumentMeta(
      googleDriveStoredMetaFromExchange(exchange),
    );
    const hasMeta = Object.keys(metaChunks).length > 0;
    if (!hasMeta && Object.keys(prior).length === 0) return;

    await drive.files.update({
      fileId,
      requestBody: {
        appProperties: hasMeta ? { ...prior, ...metaChunks } : prior,
      },
    });
  }

  private async withGoogleAuth<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (error) {
      if (error instanceof GoogleReauthRequiredException) {
        throw error;
      }
      if (isGoogleInvalidGrantError(error)) {
        throw new GoogleReauthRequiredException();
      }
      throw error;
    }
  }

  private oauth2(refreshToken: string) {
    const client = new google.auth.OAuth2(
      this.authConfig.getGoogleClientId(),
      this.authConfig.getGoogleClientSecret(),
      this.authConfig.getGoogleCallbackUrl(),
    );
    client.setCredentials({ refresh_token: refreshToken });
    return client;
  }

  private driveClient(refreshToken: string): drive_v3.Drive {
    return google.drive({ version: 'v3', auth: this.oauth2(refreshToken) });
  }

  private docsClient(refreshToken: string): docs_v1.Docs {
    return google.docs({ version: 'v1', auth: this.oauth2(refreshToken) });
  }
}

function parseTime(value: string | null | undefined): Date {
  if (!value) return new Date(0);
  const d = new Date(value);
  return Number.isFinite(d.getTime()) ? d : new Date(0);
}
