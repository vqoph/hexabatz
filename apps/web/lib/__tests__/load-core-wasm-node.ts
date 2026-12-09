/**
 * Node loader used by the Vitest specs in this app (they run in the `node`
 * environment, so the browser loader in `lib/core-wasm` cannot bind anything).
 *
 * Reads the wasm-bindgen artifact `scripts/build-wasm.sh` writes to
 * `packages/core/pkg`. Test-only — never import it from client code.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';
import { bindHexabatzCoreWasm, getHexabatzCoreWasm, type WasmCoreApi } from 'ts-shared';

/** Walk up from `startDir` to the repo root holding `packages/core/pkg`. */
function resolveCoreWasmPkgDir(startDir: string): string {
  let dir = startDir;
  for (;;) {
    const candidate = path.join(dir, 'packages', 'core', 'pkg');
    if (fs.existsSync(path.join(candidate, 'hexabatz_core.js'))) {
      return candidate;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  throw new Error(
    `hexabatz-core WASM package not found above ${startDir}. Run: bash scripts/build-wasm.sh`,
  );
}

let loadPromise: Promise<WasmCoreApi> | null = null;

export async function ensureHexabatzCoreWasmNode(): Promise<WasmCoreApi> {
  const existing = getHexabatzCoreWasm();
  if (existing) return existing;
  if (!loadPromise) {
    loadPromise = (async () => {
      const pkgDir = resolveCoreWasmPkgDir(import.meta.dirname);
      const mod = await import(
        /* @vite-ignore */
        pathToFileURL(path.join(pkgDir, 'hexabatz_core.js')).href
      );
      const bytes = fs.readFileSync(path.join(pkgDir, 'hexabatz_core_bg.wasm'));
      const api = await bindHexabatzCoreWasm(mod, bytes);
      if (!api) {
        throw new Error('Failed to bind hexabatz-core WASM in Vitest');
      }
      return api;
    })().finally(() => {
      loadPromise = null;
    });
  }
  return loadPromise;
}
