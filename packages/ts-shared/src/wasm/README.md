# hexabatz-core binding surface

`core-api.ts` is the only WASM-related module `ts-shared` owns. It holds the
typed `WasmCoreApi` surface, `bindHexabatzCoreWasm()` and the process-wide
registry that `requireHexabatzCoreWasm()` reads from — no `node:*`, no DOM, so
it bundles for the browser as safely as it is required from Nest.

Migrated document algos have no TypeScript fallback: calling them before a
loader ran throws. Layout coerce / geometry / typography / preview scale and
measure are exposed as typed helpers on the bound API. Apps load metrics from
`packages/shared-assets` (Nest: `fs` by typography id; web: static import map) —
core embeds none.

## Loaders (owned by the apps, not by `ts-shared`)

| Runtime          | Loader                                       | Source                       |
| ---------------- | -------------------------------------------- | ---------------------------- |
| Browser          | `apps/web/lib/core-wasm`                     | `/wasm/hexabatz_core.js` URL |
| Nest             | `apps/api/src/core-wasm/load-core-wasm-node` | `packages/core/pkg` on disk  |
| Web Vitest specs | `apps/web/lib/__tests__/load-core-wasm-node` | `packages/core/pkg` on disk  |

## Rebuild

```bash
bash scripts/build-wasm.sh
```
