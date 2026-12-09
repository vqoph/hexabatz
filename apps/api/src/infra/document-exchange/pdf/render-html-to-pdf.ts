import type { Browser, PDFOptions } from 'puppeteer';
import puppeteer from 'puppeteer';
import {
  requireHexabatzCoreWasm,
  type PaginationResult,
  type ResolvedPageGeometry,
} from 'ts-shared';
import { resolvePdfPaintGeometry, type ResolvedExportLayout } from '../export-layout';
import {
  buildFixedDestinationSheetsInPage,
  computeSheetClipPlan,
  injectDestinationPageSpacersInPage,
  measureDestinationFlowLineBoundsInPage,
  measureSheetStartsAfterSpacersInPage,
  peelDestinationFlowInPage,
  type PdfDomMeasurement,
  type PdfSpacerBreak,
} from './pdf-measure';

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

export type RenderHtmlToPdfOptions = {
  /** Resolved page geometry (width/height/margins in mm). */
  geometry: ResolvedPageGeometry;
  /** Full export layout — required for measure → paginate → fixed sheets. */
  layout: ResolvedExportLayout;
};

export type RenderHtmlToPdfResult = {
  bytes: Uint8Array;
  /** Destination folio count from `paginateDocument` (excludes cover). */
  destinationPageCount: number;
};

/**
 * Render destination HTML to PDF via measure → paginateDocument → spacers → sheets.
 *
 * Spacers push continuing content; post-spacer DOM measurement builds per-sheet
 * clip windows so boundaries never bisect a text line.
 */
export async function renderHtmlToPdf(
  html: string,
  options: RenderHtmlToPdfOptions,
): Promise<Uint8Array> {
  const result = await renderHtmlToPdfWithMeta(html, options);
  return result.bytes;
}

/** Same as {@link renderHtmlToPdf} but also returns destination pageCount. */
export async function renderHtmlToPdfWithMeta(
  html: string,
  options: RenderHtmlToPdfOptions,
): Promise<RenderHtmlToPdfResult> {
  try {
    return await renderOnce(html, options);
  } catch (error) {
    if (!isRecoverableBrowserError(error)) {
      throw error;
    }
    return renderOnce(html, options);
  }
}

async function renderOnce(
  html: string,
  options: RenderHtmlToPdfOptions,
): Promise<RenderHtmlToPdfResult> {
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    try {
      await page.setContent(html, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);

      const paint = resolvePdfPaintGeometry(options.geometry);
      const measured = await page.evaluate(peelDestinationFlowInPage);
      const pagination = paginateMeasuredFlow(measured, paint.contentHeightPx);

      const spacerBreaks: PdfSpacerBreak[] = pagination.breaks.map((pageBreak) => ({
        pos: pageBreak.pos,
        trailingSpacePx: pageBreak.trailingSpacePx,
        ...(pageBreak.offsetInBoxPx !== undefined
          ? { offsetInBoxPx: pageBreak.offsetInBoxPx }
          : {}),
      }));

      await page.evaluate(injectDestinationPageSpacersInPage, { breaks: spacerBreaks });

      const lineBounds = await page.evaluate(measureDestinationFlowLineBoundsInPage);
      const nominalStarts = await page.evaluate(measureSheetStartsAfterSpacersInPage, {
        pageCount: pagination.pageCount,
        contentHeightPx: paint.contentHeightPx,
      });
      const sheetPlan = computeSheetClipPlan({
        pageCount: pagination.pageCount,
        contentHeightPx: paint.contentHeightPx,
        lineBounds,
        nominalStarts,
      });

      await page.evaluate(buildFixedDestinationSheetsInPage, {
        pageCount: pagination.pageCount,
        contentHeightPx: paint.contentHeightPx,
        sheetPlan,
      });

      await page.evaluate(() => document.fonts.ready);

      const pdf = await page.pdf(buildPdfOptions(options.geometry));
      return {
        bytes: new Uint8Array(pdf),
        destinationPageCount: pagination.pageCount,
      };
    } finally {
      await page.close().catch(() => undefined);
    }
  } finally {
    await browser.close().catch(() => undefined);
  }
}

export function paginateMeasuredFlow(
  measured: PdfDomMeasurement,
  contentHeightPx: number,
): PaginationResult {
  const core = requireHexabatzCoreWasm();
  return core.paginateDocument({
    boxes: measured.boxes,
    contentHeightPx,
    linesFor: (index) => measured.lines[index] ?? [],
  });
}

export function buildPdfOptions(geometry?: ResolvedPageGeometry): PDFOptions {
  // Margins live on fixed `.pdf-sheet` / `.cover` padding so they are not
  // applied twice. Width/height fall back when the engine ignores CSS page size.
  const zeroMargin = { top: '0', right: '0', bottom: '0', left: '0' };
  if (!geometry) {
    return {
      preferCSSPageSize: true,
      printBackground: true,
      margin: zeroMargin,
      outline: true,
      tagged: true,
    };
  }

  return {
    preferCSSPageSize: true,
    printBackground: true,
    width: `${geometry.widthMm}mm`,
    height: `${geometry.heightMm}mm`,
    margin: zeroMargin,
    outline: true,
    tagged: true,
  };
}

function launchBrowser(): Promise<Browser> {
  const executablePath = process.env.PUPPETEER_EXECUTABLE_PATH?.trim();
  return puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
    ...(executablePath ? { executablePath } : {}),
  });
}
