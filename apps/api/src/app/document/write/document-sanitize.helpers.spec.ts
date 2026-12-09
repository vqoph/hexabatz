import type { DocumentPageLayout } from 'ts-shared';
import { ensureHexabatzCoreWasmNode } from '@/infra/core-wasm/load-core-wasm-node';
import {
  buildBodyExcerpt,
  sanitizeEditorAddons,
  sanitizeLayoutInput,
  sanitizePageLayout,
} from './document-sanitize.helpers';

describe('document-sanitize.helpers', () => {
  // Layout resolution runs on hexabatz-core; Nest does this at bootstrap.
  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  describe('buildBodyExcerpt', () => {
    it('collapses whitespace and trims', () => {
      expect(buildBodyExcerpt('  hello   \n  world  ')).toBe('hello world');
    });

    it('truncates long bodies to 2000 characters', () => {
      expect(buildBodyExcerpt('x'.repeat(2500))).toBe('x'.repeat(2000));
    });
  });

  describe('sanitizePageLayout', () => {
    it('keeps a valid preset', () => {
      expect(sanitizePageLayout({ preset: 'a4' })).toEqual(
        expect.objectContaining({ preset: 'a4' }),
      );
    });

    it('falls back to the default preset for missing or invalid input', () => {
      expect(sanitizePageLayout(undefined)).toEqual(expect.objectContaining({ preset: 'pocket' }));
      expect(sanitizePageLayout({ preset: 'nope' })).toEqual(
        expect.objectContaining({ preset: 'pocket' }),
      );
    });
  });

  describe('sanitizeEditorAddons', () => {
    it('keeps valid addons', () => {
      expect(sanitizeEditorAddons({ math: true })).toEqual({ math: true });
    });

    it('falls back to defaults for missing input', () => {
      expect(sanitizeEditorAddons(undefined)).toEqual({ math: false });
    });
  });

  describe('sanitizeLayoutInput', () => {
    it('returns nothing when no key was sent', () => {
      expect(sanitizeLayoutInput({})).toEqual({});
    });

    it('only returns the keys that were sent', () => {
      expect(sanitizeLayoutInput({ pageLayout: { preset: 'a4' } })).toEqual({
        pageLayout: expect.objectContaining({ preset: 'a4' }),
      });
      expect(sanitizeLayoutInput({ editorAddons: { math: true } })).toEqual({
        editorAddons: { math: true },
      });
    });

    it('normalizes invalid values to defaults', () => {
      const { pageLayout } = sanitizeLayoutInput({
        pageLayout: { preset: 'nope' } as unknown as DocumentPageLayout,
      });

      expect(pageLayout).toEqual(expect.objectContaining({ preset: 'pocket' }));
    });
  });
});
