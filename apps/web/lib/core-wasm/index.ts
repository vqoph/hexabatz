/**
 * Browser loader for the hexabatz-core WASM artifact.
 *
 * `scripts/build-wasm.sh` copies the wasm-bindgen glue into `public/wasm/`, so
 * the client fetches it at runtime instead of bundling it. The loading strategy
 * is platform-specific and therefore owned by this app; `shared` only owns the
 * typed API surface and the registry that `requireHexabatzCoreWasm()` reads
 * from.
 *
 * Import this from client code only — on the server every entry point is a
 * no-op returning `false`.
 */

import { bindHexabatzCoreWasm, getHexabatzCoreWasm } from 'ts-shared';
import type { WasmCoreApi } from 'ts-shared';

/** Absolute URL under the Next `public/` root (see `scripts/build-wasm.sh`). */
export const HXBTZ_CORE_WASM_JS_URL = '/wasm/hexabatz_core.js';

let loadPromise: Promise<WasmCoreApi | null> | null = null;

function isBrowser(): boolean {
  return typeof globalThis === 'object' && 'document' in globalThis;
}

/**
 * Load and bind the WASM module from a public URL.
 * Returns `null` outside the browser or when the artifact is missing.
 */
export async function tryLoadHexabatzCoreWasm(
  moduleUrl: string = HXBTZ_CORE_WASM_JS_URL,
): Promise<WasmCoreApi | null> {
  const existing = getHexabatzCoreWasm();
  if (existing) return existing;
  if (!isBrowser()) return null;

  try {
    // Keep the bundlers out of it: the glue is served, not compiled with the app.
    const importPkg = new Function(
      'url',
      'return import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url)',
    ) as (url: string) => Promise<object>;
    const mod = await importPkg(moduleUrl);
    return await bindHexabatzCoreWasm(mod);
  } catch {
    return null;
  }
}

/**
 * Idempotent client bootstrap used by `CoreWasmProvider`.
 * Resolves to whether migrated document algos are usable.
 */
export async function ensureHexabatzCoreWasm(): Promise<boolean> {
  if (getHexabatzCoreWasm()) return true;
  if (!isBrowser()) return false;
  if (!loadPromise) {
    loadPromise = tryLoadHexabatzCoreWasm().finally(() => {
      loadPromise = null;
    });
  }
  return (await loadPromise) !== null;
}
