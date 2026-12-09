import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ExchangeDocument } from '@/app/document-exchange/exchange-document';
import { normalizeBibliography, type CslItem, type DocumentBibliography } from 'ts-shared';

/** Temp CSL-JSON file for pandoc `--bibliography`. */
export type TempBibliographySidecar = {
  path: string;
  cleanup: () => Promise<void>;
};

type ExchangeDocumentWithBibliography = ExchangeDocument & {
  bibliography?: DocumentBibliography | null;
};

/**
 * Read an optional CSL-JSON bibliography from the exchange IR.
 *
 * Uses {@link normalizeBibliography} from ts-shared (API biblio schema).
 * Duck-typed until `ExchangeDocument` gains an official `bibliography` field.
 */
export function readExchangeBibliography(doc: ExchangeDocument): DocumentBibliography | undefined {
  const items = normalizeBibliography((doc as ExchangeDocumentWithBibliography).bibliography);
  return items.length > 0 ? items : undefined;
}

/** Write CSL-JSON to a temp file for pandoc `--citeproc --bibliography`. */
export async function createBibliographySidecar(
  items: readonly CslItem[],
): Promise<TempBibliographySidecar> {
  const dir = await mkdtemp(join(tmpdir(), 'mt-pandoc-biblio-'));
  const path = join(dir, 'bibliography.json');
  await writeFile(path, `${JSON.stringify(items, null, 2)}\n`, 'utf-8');
  return {
    path,
    cleanup: async () => {
      await rm(dir, { recursive: true, force: true });
    },
  };
}
