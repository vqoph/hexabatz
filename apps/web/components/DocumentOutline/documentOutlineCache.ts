/**
 * Outline cache for document navigation.
 * Always re-parses via core WASM (no dual outline algo).
 */
import { requireHexabatzCoreWasm, type DocumentOutline } from 'ts-shared';

export class DocumentOutlineCache {
  private _outline: DocumentOutline = { headings: [] };
  private lines: string[] = [];

  get outline(): DocumentOutline {
    return this._outline;
  }

  sync(markdown: string): void {
    this.lines = markdown.split(/\r?\n/);
    this._outline = requireHexabatzCoreWasm().parseDocumentOutline(markdown);
  }

  update(markdown: string): void {
    const normalized = markdown.split(/\r?\n/);
    if (
      normalized.length === this.lines.length &&
      normalized.every((line, i) => line === this.lines[i])
    ) {
      return;
    }
    this.sync(markdown);
  }
}
