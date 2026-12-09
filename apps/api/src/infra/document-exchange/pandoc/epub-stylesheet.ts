import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildEpubDocumentCss, type ResolvedExportLayout } from '../export-layout';

export type TempEpubStylesheet = {
  path: string;
  cleanup: () => Promise<void>;
};

/**
 * Build a temp CSS stylesheet for EPUB export with Hexabatz standard book
 * typography and reflowable margins.
 */
export async function createLayoutEpubStylesheet(
  layout: ResolvedExportLayout,
): Promise<TempEpubStylesheet> {
  const css = buildEpubDocumentCss(layout);
  const dir = await mkdtemp(join(tmpdir(), 'mt-pandoc-epub-'));
  const path = join(dir, 'stylesheet.css');
  await writeFile(path, css, 'utf-8');

  return {
    path,
    cleanup: async () => {
      await rm(dir, { recursive: true, force: true });
    },
  };
}
