# Test fixtures (`fixtures`)

Shared markdown corpora used by web, e2e, Rust core, and iOS tests. Not bundled
into the app.

## Public API

```ts
import {
  FIXTURES_DIR, // or fixturesDir
  fixturePath,
  listNamedFixtures,
  readNamedFixture,
  seedNamedFixture,
  loadFixtures,
} from 'fixtures';
```

`FIXTURES_DIR` is the absolute filesystem path to this package's `corpus/`
directory. Use it (or `fixturePath(...)`) instead of hardcoding `fixtures/` or
`../../fixtures/...`.

Named seed (`POST /api/test/fixtures`, requires `ENABLE_TEST_FIXTURES set to true` and
header `x-fixtures-token` matching `FIXTURES_TOKEN`):

```ts
import { DOCUMENT_HISTORY_FIXTURE, DEFAULT_FIXTURE_USER } from 'fixtures';

await seedNamedFixture(DOCUMENT_HISTORY_FIXTURE, {
  request, // Playwright APIRequestContext, or omit to use fetch
  // user optional: falls back to meta.json `user`, then DEFAULT_FIXTURE_USER
  user: DEFAULT_FIXTURE_USER,
  reset: true,
});
```

Re-seeding the same stem **updates the same document** (stable UUID v5 from the
filename, overridable via `{stem}.meta.json` `id`). Pass `--reset` / `reset:
true` only when you want to drop every previously registered fixture row.

## Seed CLI (one script, dynamic name)

The fixture name is the **file stem** (`long-doc-500p.md` → `long-doc-500p`).
There is not one npm script per fixture.

```bash
npm run seed:fixture -- document-history
npm run seed:fixture -- long-doc-500p
npm run seed:fixture -- short-book-notes
npm run seed:fixture -- --list
npm run seed:fixture -- --reset document-history
```

Looks up `{stem}.md` plus optional `{stem}.notes.json`, `{stem}.biblio.json`,
and `{stem}.meta.json` (`title`, `language`, `id`, optional `user`). Seedable
names are top-level `corpus/*.md` plus `editor-roundtrip/pandoc-*`. Missing
names fail with that list. The API must already be running with
`ENABLE_TEST_FIXTURES set to true` and `FIXTURES_TOKEN` set (this command does not
start it). Default is `reset: false` so multiple named seeds can coexist.

```bash
npm run seed:fixture -- editor-roundtrip/pandoc-citations
FIXTURE_USER_EMAIL=writer@example.com FIXTURE_USER_PASSWORD='your-password' \
  FIXTURES_TOKEN=change-me-fixtures-token \
  npm run seed:fixture -- editor-roundtrip/pandoc-math
```

Owner for CLI seeds: `FIXTURE_USER_*` env → meta `user` → `DEFAULT_FIXTURE_USER`
(`writer@hexabatz.com` / `password123`). Meta may also list extra `users`
(e.g. `reader@hexabatz.com`) seeded without document membership — useful for
public/private share access checks.

## Contents

| Path                                    | Role                                                             |
| --------------------------------------- | ---------------------------------------------------------------- |
| `corpus/document-history.md`            | Short history / checkpoint smoke (writer owner)                  |
| `corpus/long-doc-500p.md`               | **Generated** (~500 pocket-page editor perf benches)             |
| `corpus/long-doc-500p.notes.json`       | **Generated** notes sidecar for the long-doc fixture             |
| `corpus/long-doc-500p.meta.json`        | Hand-written seed meta (title / language)                        |
| `corpus/short-book-notes.md`            | **Generated** short annotated book (< 50 pages)                  |
| `corpus/short-book-notes.notes.json`    | **Generated** notes sidecar for the short book                   |
| `corpus/short-book-notes.meta.json`     | Hand-written seed meta (title / language)                        |
| `corpus/doc-test-count-char.md`         | Short prose golden for page-flow / measure                       |
| `corpus/note-links.md`                  | Notes link parsing samples                                       |
| `corpus/code.md`                        | Seedable inline + fenced code fixture (+ `code.meta.json`)       |
| `corpus/editor-roundtrip/*.md`          | TipTap ↔ markdown round-trip suite (`code.md` = inline + fences) |
| `corpus/editor-roundtrip/pandoc-*.md`   | Pandoc-like pack (sup/sub/strike, spans, math, cites)            |
| `corpus/editor-roundtrip/*.biblio.json` | CSL-JSON bibliography sidecar (≠ `*.notes.json`)                 |

iOS SPM cannot copy resources from outside `Tests/HexabatzTests`. Tests that
need a file from this folder resolve it from the repo tree (`#filePath` →
`packages/fixtures/corpus`), not from `Bundle.module`.

## Notes (production system)

Document notes are **not** markdown footnotes (`[^1]`), HTML `<sup>`, or
bibliographic citations (`[@key]`). The app stores:

1. Inline note links in `content.md` as `[N](note:id)` (TipTap `note:` links).
2. Note bodies in `notes.json` as `{ "notes": [ DocumentNoteRecord, ... ] }`.

Fixture sidecars use the same `*.notes.json` shape. Load them through
`POST /api/test/fixtures` with `documents[].body` + `documents[].notes`, or
`npm run seed:fixture -- <name>`.

## Bibliography vs notes

Bibliographic citations use Pandoc `[@key]` in the body and a **separate**
CSL-JSON sidecar (`*.biblio.json` in fixtures). That is not `notes.json` and
not `[N](note:id)`. Round-trip samples live under
`corpus/editor-roundtrip/` (`pandoc-citations.md` +
`pandoc-citations.biblio.json`, plus `pandoc-mixed.md` for coexistence with
notes). See `docs/editor/markdown-subset.md`.

## Long-doc perf fixture (`long-doc-500p.md`)

Markdown fixture for ~500 pocket-page editor performance / battery benches,
with real note citations throughout every chapter.

| Metric               | Value                                                             |
| -------------------- | ----------------------------------------------------------------- |
| Path                 | `packages/fixtures/corpus/long-doc-500p.md`                       |
| Notes sidecar        | `packages/fixtures/corpus/long-doc-500p.notes.json`               |
| Bytes                | **699 709** (~**683.3 KiB**)                                      |
| Characters (`wc -m`) | **695 757**                                                       |
| Est. pocket pages    | **~584** (@ **1190** chars/page, doc-test-count-char calibration) |
| Chapter markers      | **12** (`<!-- section: chapter title="…" -->`)                    |
| Notes                | **332** records / **329** inline `[N](note:id)` citations         |
| Seeded title         | **Long doc perf (500p)**                                          |

Size target: **600–750 KiB**. Page estimate is approximate (layout depends on typography / page format).

## Short annotated book (`short-book-notes.md`)

A short book (well under 50 pocket pages) with six chapters, section headings,
and a dense set of production notes — all cited via `[N](note:id)` in the markdown body.

| Metric            | Value                                                     |
| ----------------- | --------------------------------------------------------- |
| Path              | `packages/fixtures/corpus/short-book-notes.md`            |
| Notes sidecar     | `packages/fixtures/corpus/short-book-notes.notes.json`    |
| Seeded title      | **The Harbor Ledger**                                     |
| Est. pocket pages | **~28** (under 50; @ 1190 chars/page)                     |
| Chapter markers   | **6**                                                     |
| Notes             | **217** records / **218** inline `[N](note:id)` citations |

## Regenerate (gitignored corpora)

`long-doc-500p.md` / `.notes.json` and `short-book-notes.md` / `.notes.json` are
**gitignored**. Do not hand-edit them; change the script and re-run. The
`fixtures` package `build` (and root `npm run gen:fixtures`) regenerates both.
`meta.json` sidecars stay committed (seed title / language).

```bash
npm run gen:fixtures                 # from repo root
npm run gen:corpus --workspace=fixtures
# or individually:
npm run gen:long-doc --workspace=fixtures
npm run gen:short-book-notes --workspace=fixtures
```

`cargo test -p hexabatz-core`, `npm run test:core`, CI core coverage, e2e, and
`npm run build:ios` all generate these files before tests that need them.

Optional output path:

```bash
./packages/fixtures/scripts/gen-long-doc-fixture.sh /path/to/output.md
python3 ./packages/fixtures/scripts/gen-short-book-notes-fixture.py /path/to/output.md
```

Each command also writes a sibling `*.notes.json`.

## Long-document perf

Use this fixture to exercise the sliding edit window. Principle and usage: `docs/editor/edit-window.md`.
