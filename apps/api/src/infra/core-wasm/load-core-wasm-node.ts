/**
 * Nest-side loader for the hexabatz-core WASM artifact built by
 * `scripts/build-wasm.sh` into `packages/core/pkg`.
 *
 * The loading strategy is platform-specific, so it lives with the app that
 * needs it: `shared` only owns the typed API surface and the registry every
 * `requireHexabatzCoreWasm()` caller reads from.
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

/**
 * Native ESM glue + wasm bytes, stored on the real Node `Buffer` constructor.
 * Jest tears down `globalThis` and the module registry after every spec file;
 * a second `import()` then throws "Test environment has been torn down".
 * `Symbol.for` is per-realm (each Jest isolate is a new vm.Context), so a
 * string key on a host object is required. wasm-bindgen's init is idempotent,
 * so later files only re-bind.
 */
const HOST_CACHE_KEY = '__hexabatzCoreWasmNative';

type HostWasmCache = { mod: object; bytes: Buffer };

function nativeHost(): Record<string, HostWasmCache | undefined> {
  return Buffer as unknown as Record<string, HostWasmCache | undefined>;
}

async function importCoreWasmNative(): Promise<HostWasmCache> {
  const host = nativeHost();
  const cached = host[HOST_CACHE_KEY];
  if (cached) return cached;

  // `__dirname` is dist/core-wasm after `nest build`, src/core-wasm under ts-jest.
  const pkgDir = resolveCoreWasmPkgDir(__dirname);
  // Preserve a native ESM import — tsc's CommonJS output would rewrite
  // `import()` to `require()`, which cannot load the wasm-bindgen glue.
  const importEsm = new Function('url', 'return import(url)') as (url: string) => Promise<object>;
  const cache: HostWasmCache = {
    mod: await importEsm(pathToFileURL(path.join(pkgDir, 'hexabatz_core.js')).href),
    bytes: fs.readFileSync(path.join(pkgDir, 'hexabatz_core_bg.wasm')),
  };
  host[HOST_CACHE_KEY] = cache;
  return cache;
}

/**
 * Bind hexabatz-core once for the Nest process (fail loud if missing).
 * Called at bootstrap, before any request can reach a migrated document algo.
 */
export async function ensureHexabatzCoreWasmNode(): Promise<WasmCoreApi> {
  const existing = getHexabatzCoreWasm();
  if (existing) return existing;
  if (!loadPromise) {
    loadPromise = (async () => {
      const { mod, bytes } = await importCoreWasmNative();
      const api = await bindHexabatzCoreWasm(mod, bytes);
      if (!api) {
        throw new Error('Failed to bind hexabatz-core WASM in Nest');
      }
      return api;
    })().finally(() => {
      loadPromise = null;
    });
  }
  return loadPromise;
}
