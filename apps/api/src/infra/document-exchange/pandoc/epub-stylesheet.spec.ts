import { readFile, stat } from 'node:fs/promises';
import { ensureHexabatzCoreWasmNode } from '@/infra/core-wasm/load-core-wasm-node';
import { resolveExportLayout } from '../export-layout';
import { createLayoutEpubStylesheet } from './epub-stylesheet';

describe('createLayoutEpubStylesheet', () => {
  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  it('writes a temporary CSS file with epub styling and cleans it up', async () => {
    const layout = resolveExportLayout({
      typography: 'source-sans-3',
    });

    const temp = await createLayoutEpubStylesheet(layout);
    expect(temp.path).toMatch(/stylesheet\.css$/);

    const content = await readFile(temp.path, 'utf-8');
    expect(content).toContain('Source Sans 3');
    expect(content).toContain('padding: 0 1.5em;');
    expect(content).toContain('text-indent: 1.4em;');

    await temp.cleanup();

    await expect(stat(temp.path)).rejects.toThrow();
  });
});
