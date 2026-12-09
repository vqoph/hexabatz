# shared-assets

OFL document fonts, licenses, **generated advance metrics**, and **Codex card
colors** used by Hexabatz measure / pagination / Codex UI (web, API, iOS).

The Rust core stays font-agnostic and paint-agnostic: apps load a metrics JSON by
typography id into measure, and load Codex colors from `codex/colors.json`. Adding a
font = drop TTF + licence → regenerate JSON → commit; **no WASM rebuild**. Adding
or changing a Codex token / palette / hex = edit `codex/colors.json` only (TS, Swift,
and Nest `@IsIn` derive from it — no Rust color module).

## Layout

```
packages/shared-assets/
  fonts/              # OFL TTFs — regular (400) + bold (700) + italic (400)
  licenses/           # SIL OFL texts (*-OFL.txt)
  metrics/            # Generated + gitignored advance-metrics JSON: literata.json, …
  codex/              # colors.json (hex + _rules)
  styles/             # Destination paint CSS (pages + PDF SoT)
  scripts/
    generate-font-metrics.mjs
    copy-fonts-to-ios.sh   # fonts + metrics + codex/colors.json → iOS Resources
  package.json
  README.md
```

iOS copies under `apps/ios/Sources/Hexabatz/Resources/{Fonts,Metrics,Codex}` are
**gitignored**. Regenerate with `npm run copy:fonts:ios` (or `npm run build:ios`).

## Bundled faces

Latin-subset static TTFs from [Fontsource](https://fontsource.org/)
(`cdn.jsdelivr.net/fontsource/fonts/{id}@5.2.5/latin-{weight}-{style}.ttf`).

Each family includes regular (400), bold (700), and italic (400) for the iOS
markdown highlighter. Measure / pagination metrics use **only** the regular face.
Licenses: `licenses/*-OFL.txt` (from google/fonts).

| Id                | Faces                                          |
| ----------------- | ---------------------------------------------- |
| literata          | Literata-Regular / Bold / Italic               |
| source-serif-4    | SourceSerif4-Regular / Bold / Italic           |
| libre-baskerville | LibreBaskerville-Regular / Bold / Italic       |
| inter             | Inter-Regular / Bold / Italic                  |
| source-sans-3     | SourceSans3ExtraLight-Regular / Bold / Italic* |
| jetbrains-mono    | JetBrainsMono-Regular / Bold / Italic          |

\* Fontsource names the Source Sans 3 latin instances `ExtraLight` in the
PostScript name table; `usWeightClass` is still 400 / 700.

## Typography ids (measure)

Same stable ids as `packages/ts-shared` / iOS `DocumentTypography`:

| Id                  | Face file (metrics SoT)            |
| ------------------- | ---------------------------------- |
| `literata`          | `literata-400-normal.ttf`          |
| `source-serif-4`    | `source-serif-4-400-normal.ttf`    |
| `libre-baskerville` | `libre-baskerville-400-normal.ttf` |
| `inter`             | `inter-400-normal.ttf`             |
| `source-sans-3`     | `source-sans-3-400-normal.ttf`     |
| `jetbrains-mono`    | `jetbrains-mono-400-normal.ttf`    |

## Metrics JSON schema

CamelCase, one file per id under `metrics/<id>.json`:

```json
{
  "id": "literata",
  "unitsPerEm": 1000,
  "advances": { " ": 200, "A": 733 },
  "fallbackAdvance": 447
}
```

- `advances`: single-character JSON keys → advance width in **font units**
  (matches core `TableMeasurer` lookup)
- `fallbackAdvance`: used when a character is missing from `advances`
- Runtime width ≈ `sum(advances) / unitsPerEm * sizePx` (no kerning in V1)

Latin + punctuation only (not the full Unicode cmap). Regenerated with **fontkit**
at generate time only — fontkit is **not** a runtime dependency of apps.

## Commands

From the **repo root**:

```bash
npm run generate:font-metrics   # regenerate metrics/*.json
npm run copy:fonts:ios          # copy fonts/ + licenses/ + metrics + Codex colors.json into iOS Resources
```

Or from this package:

```bash
npm run generate
npm run copy:ios
```

## Loading metrics from other packages

### Node (API / scripts)

Resolve the package root, then read `metrics/<id>.json`:

```js
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const root = dirname(require.resolve('shared-assets/package.json'));
const metricsJson = readFileSync(join(root, 'metrics', 'literata.json'), 'utf8');
```

Add a workspace dependency: `"shared-assets": "*"` in the consuming `package.json`.

### Bundlers / web

Static import via package exports (used by `apps/web/lib/document-layout/font-advance-metrics.ts`):

```ts
import literataMetrics from 'shared-assets/metrics/literata.json';
```

`package.json` exports `./metrics/*.json`, `./codex/*.json`, `./fonts/*`, and `./styles/*` for this purpose.

### Codex colors (web / iOS / Nest)

Single source: token → `{ light, dark: { bg, border } }` hex **plus** `_rules`
(`tokens`, `default`, `palettes` by layer):

```ts
import colorsJson from 'shared-assets/codex/colors.json';
```

Web resolves paint and rules in `apps/web/lib/codex/codex-card-colors.ts` /
`packages/ts-shared` color helpers. iOS loads the copied
`Resources/Codex/colors.json` via `CodexCardColors` and derives the same rules.
Nest derives `@IsIn` allowlists from `_rules.tokens`. Do **not** hard-code token
or palette arrays in TS or Swift.

### Destination page CSS

Static book paint (justify, dialogue hanging, chapter endnotes) lives in
`styles/destination-page.css`. Web imports it; the API inlines it into PDF HTML
and only adds dynamic `@page` / `@font-face` / CSS variable values.

Pass the JSON string (or serialized object) into the core measure API as
`metricsJson` — do not embed TTFs in the WASM binary.

## Adding a font

1. Add `fonts/<id>-400-normal.ttf` (measure) plus `-700-normal.ttf` / `-400-italic.ttf`
   for iOS highlighter, and `licenses/<id>-OFL.txt`
2. Register the id ↔ regular file in `scripts/generate-font-metrics.mjs`
3. Keep typography id lists in sync (`document-typography.ts`, iOS, API DTOs)
4. Run `npm run generate:font-metrics` (or any turbo `build` that depends on
   shared-assets) — metrics JSON are gitignored
5. Run `npm run copy:fonts:ios` before building the iOS app
