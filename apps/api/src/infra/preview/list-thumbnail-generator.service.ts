import { Injectable, OnModuleDestroy } from '@nestjs/common';
import type { Browser } from 'puppeteer';
import puppeteer from 'puppeteer';
import sharp from 'sharp';
import {
  ListThumbnailGeneratorPort,
  type ListThumbnailRenderOptions,
} from '@/app/document/ports/list-thumbnail-generator.port';
import type { ListPreviewJson } from '@/app/document/preview/list-preview.types';
import { buildPreviewDocumentHtml } from './preview-render-template';

export type { ListThumbnailRenderOptions };

function isRecoverableBrowserError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const message = error.message.toLowerCase();
  return (
    message.includes('connection closed') ||
    message.includes('target closed') ||
    message.includes('session closed') ||
    message.includes('browser has disconnected') ||
    message.includes('protocol error')
  );
}

@Injectable()
export class ListThumbnailGeneratorService
  extends ListThumbnailGeneratorPort
  implements OnModuleDestroy
{
  private browserPromise: Promise<Browser> | null = null;

  async render(listPreview: ListPreviewJson, options: ListThumbnailRenderOptions): Promise<Buffer> {
    try {
      return await this.renderOnce(listPreview, options);
    } catch (error) {
      if (!isRecoverableBrowserError(error)) {
        throw error;
      }
      await this.resetBrowser();
      return this.renderOnce(listPreview, options);
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.resetBrowser();
  }

  private async renderOnce(
    listPreview: ListPreviewJson,
    options: ListThumbnailRenderOptions,
  ): Promise<Buffer> {
    const { html, viewportWidth, viewportHeight } = buildPreviewDocumentHtml(listPreview, options);
    const browser = await this.getBrowser();
    const page = await browser.newPage();
    try {
      await page.setViewport({
        width: viewportWidth,
        height: viewportHeight,
        deviceScaleFactor: 2,
      });
      await page.setContent(html, { waitUntil: 'load' });
      const screenshot = await page.screenshot({
        type: 'png',
        omitBackground: true,
      });
      return sharp(screenshot).grayscale().png().toBuffer();
    } finally {
      await page.close();
    }
  }

  private async resetBrowser(): Promise<void> {
    if (!this.browserPromise) return;
    const browser = await this.browserPromise.catch(() => null);
    this.browserPromise = null;
    await browser?.close().catch(() => undefined);
  }

  private getBrowser(): Promise<Browser> {
    if (!this.browserPromise) {
      const executablePath = process.env.PUPPETEER_EXECUTABLE_PATH?.trim();
      this.browserPromise = puppeteer
        .launch({
          headless: true,
          args: ['--no-sandbox', '--disable-setuid-sandbox'],
          ...(executablePath ? { executablePath } : {}),
        })
        .catch(async (error) => {
          this.browserPromise = null;
          throw error;
        });
    }
    return this.browserPromise;
  }
}
