import { ListThumbnailGeneratorService } from './list-thumbnail-generator.service';
import * as previewTemplate from './preview-render-template';

jest.mock('puppeteer', () => ({
  __esModule: true,
  default: {
    launch: jest.fn(),
  },
}));

jest.mock('sharp', () => {
  const sharpMock = jest.fn(() => ({
    grayscale: jest.fn().mockReturnThis(),
    png: jest.fn().mockReturnThis(),
    toBuffer: jest.fn().mockResolvedValue(Buffer.from('grayscale-png')),
  }));
  return {
    __esModule: true,
    default: sharpMock,
  };
});

import puppeteer from 'puppeteer';
import sharp from 'sharp';

describe('ListThumbnailGeneratorService', () => {
  const screenshotBuffer = Buffer.from('raw-screenshot');
  const mockScreenshot = jest.fn().mockResolvedValue(screenshotBuffer);
  const mockSetContent = jest.fn().mockResolvedValue(undefined);
  const mockSetViewport = jest.fn().mockResolvedValue(undefined);
  const mockPageClose = jest.fn().mockResolvedValue(undefined);
  const mockNewPage = jest.fn().mockResolvedValue({
    setViewport: mockSetViewport,
    setContent: mockSetContent,
    screenshot: mockScreenshot,
    close: mockPageClose,
  });
  const mockBrowserClose = jest.fn().mockResolvedValue(undefined);
  const mockLaunch = jest.mocked(puppeteer.launch);

  let service: ListThumbnailGeneratorService;

  beforeEach(() => {
    jest.clearAllMocks();
    mockLaunch.mockResolvedValue({
      newPage: mockNewPage,
      close: mockBrowserClose,
    } as never);
    jest.spyOn(previewTemplate, 'buildPreviewDocumentHtml').mockReturnValue({
      html: '<!DOCTYPE html><html><body>preview</body></html>',
      viewportWidth: 440,
      viewportHeight: 200,
    });
    service = new ListThumbnailGeneratorService();
  });

  afterEach(async () => {
    await service.onModuleDestroy();
  });

  it('renders HTML via puppeteer and post-processes with sharp grayscale', async () => {
    const buildSpy = jest.mocked(previewTemplate.buildPreviewDocumentHtml);
    const listPreview = {
      blocks: [
        {
          kind: 'paragraph',
          spans: [{ text: 'Hello preview.' }],
        },
      ],
    };
    const pageLayout = { preset: 'pocket' as const };

    const result = await service.render(listPreview, {
      variant: 'light',
      pageLayout,
      typography: 'literata',
    });

    expect(buildSpy).toHaveBeenCalledWith(listPreview, {
      variant: 'light',
      pageLayout,
      typography: 'literata',
    });
    expect(mockLaunch).toHaveBeenCalledTimes(1);
    expect(mockLaunch).toHaveBeenCalledWith(
      expect.objectContaining({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
      }),
    );
    expect(mockLaunch.mock.calls[0]?.[0]).not.toHaveProperty('executablePath');
    expect(mockSetViewport).toHaveBeenCalledWith(
      expect.objectContaining({
        deviceScaleFactor: 2,
      }),
    );
    expect(mockSetContent).toHaveBeenCalledWith(expect.stringContaining('<!DOCTYPE html>'), {
      waitUntil: 'load',
    });
    expect(mockScreenshot).toHaveBeenCalledWith({
      type: 'png',
      omitBackground: true,
    });
    expect(sharp).toHaveBeenCalledWith(screenshotBuffer);
    expect(result).toEqual(Buffer.from('grayscale-png'));
    expect(mockPageClose).toHaveBeenCalled();
  });

  it('passes PUPPETEER_EXECUTABLE_PATH when set', async () => {
    const previous = process.env.PUPPETEER_EXECUTABLE_PATH;
    process.env.PUPPETEER_EXECUTABLE_PATH = '/usr/bin/chromium';
    try {
      const fresh = new ListThumbnailGeneratorService();
      await fresh.render(
        { blocks: [] },
        {
          variant: 'light',
          pageLayout: { preset: 'a4' },
        },
      );
      expect(mockLaunch).toHaveBeenCalledWith(
        expect.objectContaining({ executablePath: '/usr/bin/chromium' }),
      );
      await fresh.onModuleDestroy();
    } finally {
      if (previous === undefined) {
        delete process.env.PUPPETEER_EXECUTABLE_PATH;
      } else {
        process.env.PUPPETEER_EXECUTABLE_PATH = previous;
      }
    }
  });
  it('reuses the browser across consecutive renders', async () => {
    const listPreview = { blocks: [] };
    await service.render(listPreview, {
      variant: 'dark',
      pageLayout: { preset: 'a4' },
    });
    await service.render(listPreview, {
      variant: 'light',
      pageLayout: { preset: 'a4' },
    });
    expect(mockLaunch).toHaveBeenCalledTimes(1);
    expect(mockNewPage).toHaveBeenCalledTimes(2);
  });
});
