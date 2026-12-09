# Contributing

Thanks for considering a contribution to Hexabatz.

## Naming

Commercial display name is swappable; technical identity stays on the hexabatz /
hxbtz forms.

| Layer                | Form                              | Example                                    | Role                                      |
| -------------------- | --------------------------------- | ------------------------------------------ | ----------------------------------------- |
| Commercial / display | `Hexabatz`                        | titles, logos, i18n, `CFBundleDisplayName` | Only place to change for a future rebrand |
| Slug technique       | `hexabatz`                        | npm, docker, deep link, DB, emails         | Stable project identity                   |
| PascalCase technique | `Hexabatz`                        | `HexabatzApp`, `requireHexabatzCoreWasm`   | Classes / modules                         |
| Crate / lib          | `hexabatz-core` / `hexabatz_core` | Cargo, WASM, UniFFI                        | Rust / UniFFI identity                    |
| Short `hxbtz`        | `HXBTZ_*`                         | `HXBTZ_CORE_WASM_JS_URL`                   | Abbreviation; not the module name         |

**Principle:** display via the brand layer (`PRODUCT_NAME` / `PRODUCT_SLUG` in
`packages/ts-shared/src/brand.ts`); code uses `hexabatz` / `Hexabatz`
independently of a future commercial rename.

Locale strings that mention the product use `{productName}` interpolation.
`useTranslations()` always injects `productName` from `PRODUCT_NAME`.

## Development

See the root [README](./README.md) and [docs/](./docs/) for architecture and
setup. Prefer opening a GitHub issue for engineering backlog items that are not
yet scheduled in the public [roadmap](./docs/roadmap/roadmap.md).
