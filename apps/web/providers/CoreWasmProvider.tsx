import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { isHexabatzCoreWasmReady } from 'ts-shared';
import { ensureHexabatzCoreWasm } from '@/lib/core-wasm';

const CoreWasmReadyContext = createContext(false);

/**
 * Kicks off hexabatz-core WASM once for the app shell.
 * Renders children immediately — document UI gates on {@link useHexabatzCoreReady}.
 *
 * Fast Refresh / HMR can remount `ts-shared`'s registry (`loadedApi = null`) while
 * React trees stay mounted. {@link useHexabatzCoreReady} always checks the live
 * registry and re-runs the loader when it was cleared.
 */
export function CoreWasmProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(isHexabatzCoreWasmReady);

  useEffect(() => {
    let cancelled = false;
    void ensureHexabatzCoreWasm().then((ok) => {
      if (!cancelled) setReady(ok);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <CoreWasmReadyContext.Provider value={ready && isHexabatzCoreWasmReady()}>
      {children}
    </CoreWasmReadyContext.Provider>
  );
}

/** Whether hexabatz-core WASM is bound and safe to `require`. */
export function useHexabatzCoreReady(): boolean {
  // Subscribe so the initial provider load wakes document UI.
  useContext(CoreWasmReadyContext);
  const [, setReloadTick] = useState(0);
  const registryReady = isHexabatzCoreWasmReady();

  // After HMR clears the registry, re-bind and re-render so we leave the
  // loading gate (provider may stay mounted with stale React state).
  useEffect(() => {
    if (registryReady) return;
    let cancelled = false;
    void ensureHexabatzCoreWasm().then((ok) => {
      if (!cancelled && ok) setReloadTick((n) => n + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [registryReady]);

  return isHexabatzCoreWasmReady();
}
