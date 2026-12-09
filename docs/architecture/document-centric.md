# Architecture Plan: Document-Centric Markdown

Status: largely implemented (web + API on the document model; Swift client still separate)  
Base: NestJS + Next.js monorepo — `Document` with markdown body + sidecar notes/codex

## 1. Goal

Rename **`Project` → `Document`**, then collapse the typed, fragmented model into a single concept:

> A **document** is a markdown file. Everything else (title, chapters, notes, tags, sync state) is **metadata** derived from or attached to that file.

Users create and open documents (Google Docs–like list), then edit one continuous markdown text with light enrichment and explicit section/chapter separators. The existing fullscreen editing experience is kept and becomes the primary surface.

### 1.1 Naming: `Project` → `Document`

This is a hard rename, not an alias. Everywhere the product says “project”, it becomes “document”.

| From                                | To                                                      |
| ----------------------------------- | ------------------------------------------------------- |
| `Project`                           | `Document`                                              |
| `ProjectType`                       | removed (no type enum; optional tags in metadata later) |
| `ProjectMember`                     | `DocumentMember`                                        |
| `ProjectPassage`                    | removed (content is the document body)                  |
| table `projects`                    | `documents`                                             |
| table `project_members`             | `document_members`                                      |
| routes `/projects`                  | `/documents`                                            |
| UI `ProjectList` / `ProjectSidebar` | `DocumentList` / document outline sidebar               |
| i18n keys `projects.*`              | `documents.*`                                           |
| CASL subject `Project`              | `Document`                                              |
| JWT membership claims on projects   | membership claims on documents                          |

Keep `User`, JWT auth, and hexagonal layering. Adapt ports/use-cases/controllers from `project/*` to `document/*`.

## 2. Current pain (what we remove)

| Current piece                                      | Why it goes                                                                       |
| -------------------------------------------------- | --------------------------------------------------------------------------------- |
| `Project` name                                     | Renamed to `Document` (same container idea, new product language)                 |
| `ProjectType` (`story` / `short-story` / `poetry`) | Forks API validation, sidebar, routes, create form                                |
| `Chapter` entity + CRUD                            | Becomes markdown headings / section separators                                    |
| `Passage` + `PassageVersion` as primary content    | Content lives in the document body                                                |
| `ChapterPassage` / `ProjectPassage` join tables    | Dual ownership is the heaviest coupling                                           |
| `Note` / `Poem` as sibling resources               | Notes become markdown annotations or frontmatter blocks; poems are just documents |
| Separate list UIs for chapters / notes / poems     | One document editor + outline derived from markdown                               |
| Event publish without subscribers                  | Subscribers wired: API SSE carries lock/revision hints; body still via GET        |

Auth (`User`, JWT), membership (`DocumentMember`), and hexagonal layering stay.

## 3. Target domain model

```
User
 └─ Document (1 file = 1 writing work)
      ├─ body: markdown text (source of truth for prose)
      ├─ meta: YAML frontmatter and/or sidecar JSON
      ├─ outline: derived from headings / section markers
      ├─ notes: metadata annotations (anchors into the body)
      ├─ revisions: optional append-only history of body snapshots
      └─ members / ACL (same role model as today)
```

### 3.1 Document file format

Prefer **one markdown file with YAML frontmatter** when meta stays small and human-readable:

```markdown
---
id: 7f3a…
title: Untitled
author: Ada
language: fr
createdAt: 2026-07-31T12:00:00Z
updatedAt: 2026-07-31T12:00:00Z
revision: 12
---

# Chapter 1 — Departure

First paragraph with a citation [1](note:n1).

---

# Chapter 2 — Arrival

…
```

Sidecar files hold notes and other machine state (implemented layout under the file store):

```
documents/{id}/
  content.md          # body (prose + `[N](note:id)` citations)
  notes.json          # DocumentNoteRecord[] sidecar
  meta.json           # tags, collaborators cache, sync vector clock (as needed)
  biblio.json         # optional CSL bibliography
  index.json          # optional cached outline / inverted terms (regenerable)
```

Rule of thumb:

- **Readable author intent** → markdown / frontmatter
- **Machine state** (indexes, CRDT/vector clocks, large note payloads) → JSON sidecar
- Sidecar is never the source of truth for prose; `content.md` is

### 3.2 Chapters / sections

No separate chapter table.

Convention in the body:

1. ATX headings (`#`, `##`, …) define the outline
2. Optional explicit separator block for UI “Insert chapter break”:

```markdown
<!-- section: chapter title="Departure" -->
```

The server (and clients) parse the body → outline tree. Moving / renaming a chapter = editing markdown, not mutating a join table.

### 3.3 Notes

**Implemented:** inline citations in the body as `[N](note:id)` plus a sidecar `notes.json` (`DocumentNoteRecord[]`). Display numbers are renumbered on save; the note id in the URL is stable. Every note must be cited in the body; ideas and lore live in the Codex.

The older HTML comment markers (`<!-- note:id=… -->`) are not used on the wire format.

Search indexes both body text and note text.

### 3.4 Versioning

Document history is an append-only **checkpoint store** separate from the
optimistic-concurrency `revision` counter. See
[`docs/adr/0001-document-versioning.md`](../adr/0001-document-versioning.md).

- Successful content PUTs may create a content-addressed checkpoint under a
  smart policy (`auto` ≥ configured interval, default 3 min via `DOCUMENT_CHECKPOINT_MIN_INTERVAL_MS`; `manual` always; `skip` never)
- Timeline metadata lives in Postgres (`document_checkpoints`); envelope bytes
  live under `history/objects/` (S3-compatible storage; MinIO in local/dev)
- APIs: `GET …/revisions`, `GET …/revisions/:n`, `POST …/revisions/:n/restore`
- Visual diffs are computed client-side between two plaintext snapshots
- Passage-level history is not used; compare whole-document checkpoints instead

## 4. Storage architecture

### 4.1 Server (web path unchanged at the edge)

Clients still talk to the **HTTP API only**. The API becomes a thin façade over a **document file store**:

```
Client (Web / Swift)
    │  REST (and later optional SSE/WS for sync hints)
    ▼
API (NestJS)
    ├─ DocumentUseCases
    ├─ DocumentFileStore (S3)
    ├─ DocumentIndex (Postgres or embedded search)
    └─ Auth / ACL
```

PostgreSQL keeps:

- users, sessions, ACL / membership
- document registry row: `id`, `ownerId`, `title`, `path`, `revision`, `updatedAt`, search pointers
- document checkpoint timeline: `document_checkpoints` (metadata only; no body)

Prose + notes live behind `DocumentFileStorePort` (S3-compatible):

- Head: `documents/{id}/head/{content.md,notes.json,meta.json}`
- History envelopes (content-addressed): `documents/{id}/history/objects/{hh}/{sha256}`

Checkpoint timeline metadata lives in Postgres (`document_checkpoints`). The API
is the only I/O facade (no client presigned writes). Security posture matches
Google Docs / Infomaniak: TLS + at-rest encryption; server reads plaintext for
FTS / thumbs / restore. E2EE is out of scope.

### 4.2 Indexing & search

Build an **inverted index** (or use Postgres `tsvector` / SQLite FTS on Swift) from:

- title + frontmatter fields
- body tokens
- note text
- heading titles (boosted)

Index is **derived**: rebuildable from files. Never hand-edit as source of truth.

API:

- `GET /documents?q=` → ranked hits with snippet + document id
- index update on every successful write (async job OK)

### 4.3 Swift local store + background sync

Local:

- same file layout under app container (`Documents/{id}/content.md` + `meta.json`)
- local SQLite (or equivalent) for registry + FTS + sync queue
- editor reads/writes local files first (offline-capable)

Sync:

- background uploader/downloader talking to the same document API
- each document carries `revision` + optional `vectorClock` / `clientId` + `updatedAt`
- conflict policy (v1): **last-write-wins on whole document** with server rejecting stale `If-Match: revision`; on 409, client fetches server copy, diffs, and either auto-merges non-overlapping edits or surfaces a conflict UI
- do not invent CRDT in v1 unless required; design APIs so a future OT/CRDT layer can replace LWW without changing the file format

Concurrency checklist:

- optimistic concurrency via `revision` / ETag on every `PUT`
- single-flight save per document on client
- sync queue ordered per document id
- never overwrite local dirty buffer with remote without merge path

## 5. API surface (simplified)

Keep auth/profile. Rename `/projects` → `/documents` and drop the typed child tree.

| Method   | Path                                  | Role                                    |
| -------- | ------------------------------------- | --------------------------------------- |
| `GET`    | `/documents`                          | List (filter, search) — was `/projects` |
| `POST`   | `/documents`                          | Create empty markdown doc               |
| `GET`    | `/documents/:id`                      | Meta + body (or body-only variant)      |
| `PUT`    | `/documents/:id`                      | Replace body/meta (`If-Match` revision) |
| `PATCH`  | `/documents/:id`                      | Title / meta only                       |
| `DELETE` | `/documents/:id`                      | Soft or hard delete                     |
| `GET`    | `/documents/:id/outline`              | Parsed headings/sections                |
| `GET`    | `/documents/:id/revisions`            | History                                 |
| `POST`   | `/documents/:id/revisions/:n/restore` | Rollback                                |
| `GET`    | `/documents/:id/raw`                  | Raw markdown (optional)                 |
| `…`      | `/documents/:id/members`              | ACL — was project members               |

**Delete entire modules** once migrated:

- `/projects` (after rename cutover), `/chapters`, `/passages`, `/notes`, `/poems`
- related use-cases, repositories, DTOs, web RTK endpoints, sidebar sections

## 6. UI changes

### 6.1 Main screen (Google Docs–like)

- Stop “create project + type” — vocabulary is **document** only
- Grid/list of **documents** (title, snippet, updatedAt)
- Primary CTA: **New document** → creates empty md → opens editor
- Optional: rename inline, delete, search box (hits inverted index)

Routes sketch:

- `/` or `/documents` — library (was `/projects` / `/dashboard`)
- `/documents/:id` — editor (replaces `/projects/:id/passages/:passageId`)
- `/documents/new` — optional thin create route (was `/projects/new`)

Remove the type picker and type-specific overview pages.

### 6.2 Document screen

One composition:

1. **Fullscreen markdown editor** — TipTap visual mode + CodeMirror 6 source mode
2. **Insert chapter** — inserts `<!-- section: chapter title="…" -->` (shared core syntax)
3. **Dialogue** — paragraphs prefixed with the em dash (`—` / `DIALOGUE_MARK`); visual mode shows a CSS marker, source keeps the prefix
4. **Outline panel** — derived from headings + chapter markers; click-to-scroll (including source-mode line scroll)
5. **Notes panel** — lists sidecar notes; create inserts `[N](note:id)` at the caret and opens the note editor
6. **Edit window** — long documents mount a sliding segment window (WASM `DocumentEditWindow`) so TipTap/CM only hold a slice; edge scroll shifts the window
7. **Autosave** — debounced `PUT /documents/:id` (~1s via `AUTOSAVE_DEBOUNCE_MS`) while focused; Cmd/Ctrl+S forces a manual checkpoint

No cards for chapters/notes as separate destinations. Outline and notes are facets of the open document.

### 6.3 What stays visually

- Editor chrome (`RichTextEditor`: TipTap + CM6 source, find bar, cloud sync status)
- Auth, theme, i18n shell
- Debounced autosave + Cmd/Ctrl+S

## 7. Codebase impact map

### Rename (Project → Document)

**API**

- `project.entity.ts` → `document.entity.ts` (`tableName: 'documents'`)
- `project-member.entity.ts` → `document-member.entity.ts`
- `app/project/*` → `app/document/*` (ports, use-cases, module)
- `api/projects/*` → `api/documents/*` (controller, DTOs)
- repositories, AbilityFactory subject, JWT membership payload fields
- DB migration: rename tables/FKs `projects` → `documents`, `project_members` → `document_members`

**Web**

- routes `app/projects/**` → `app/documents/**`
- `ProjectList` → `DocumentList`
- `ProjectSidebar` → outline sidebar (name without “Project”)
- store tags / i18n: `projects` → `documents`
- regenerate RTK client from OpenAPI after path rename

### Remove (after migration)

**API**

- entities: `chapter`, `passage`, `passage-version`, `chapter-passage`, `project-passage`, `note`, `poem`
- use-case modules: chapter, passage, note, poem, project-passage
- controllers/DTOs under those folders
- `ProjectType` enum and all type guards

**Web**

- create-with-type flow
- routes: `chapters`, `notes`, `poems`, `passages` list pages (content lives in the document editor)
- type-specific sidebar forks

**Docs / README**

- drop project-types section; product language is documents only

### Add

- `Document` registry entity + file store adapter (after rename, extend the renamed entity)
- markdown parse/outline service (shared package — finally use `packages/shared`)
- search indexer
- web document library + single editor route
- Swift: local file store, FTS, sync queue (new app target; not in this repo yet)

### Keep / adapt

- hexagonal folders
- JWT auth, CASL abilities (resource name `Document`)
- MikroORM for registry/ACL (not for prose blobs)
- OpenAPI → RTK codegen pipeline

## 8. Migration strategy

Assume existing user data must not be lost.

1. **Rename** `Project` → `Document` in code + DB (`projects` → `documents`, members table, routes, UI copy). IDs stay stable: each former project row becomes a document row with the same UUID.
2. **Introduce** file store + body field / `content.md` beside the renamed registry (feature flag OK).
3. **Migrate** content into each document:
   - story: concatenate chapter passages in order with `# Chapter title` separators → one `content.md`
   - short-story: concatenate former project passages with separators
   - poetry: one document per poem **or** one document with poem headings; notes → markers/sidecar
4. **Backfill** search index from files.
5. **Switch** web UI to the single-document editor; hide old child routes.
6. **Delete** obsolete tables, modules, and UI once traffic is on the new path.
7. **Swift** lands against the document API only (no `/projects` endpoints).

No separate project→document id mapping table is required if UUIDs are preserved on rename; keep a mapping only if poems split into multiple documents.

## 9. Implementation phases

### Phase 0 — Decide formats

- frontmatter-only vs `content.md` + `meta.json`
- section marker syntax
- note anchoring strategy (A or B)
- conflict policy v1 (LWW + If-Match)

### Phase 1 — Rename Project → Document

- entity, tables, members, ports, use-cases, controllers, DTOs
- OpenAPI `/documents`, web routes, components, i18n
- CASL + JWT claim field rename
- no behavior change yet (chapters/passages/notes still attached during this step if needed for cutover)

### Phase 2 — Server document core

- file store + body as markdown source of truth
- CRUD + `If-Match` revision
- outline parser
- search index (Postgres FTS acceptable for v1)
- OpenAPI update

### Phase 3 — Web UI

- document library (main screen)
- single document editor route (reuse editor)
- outline panel + insert section
- remove type picker / typed CRUD UX
- regenerate API client

### Phase 4 — Cut legacy

- data migrator (passages/chapters/notes/poems → markdown body)
- delete chapter/passage/note/poem/`ProjectType` code and tables
- simplify sidebar and i18n keys

### Phase 5 — Sync-ready API

- ETag/revision hardening
- optional sync cursor / `since` endpoint for Swift
- conflict error contract documented

### Phase 6 — Swift client (separate codebase)

- local markdown store + FTS
- background sync queue
- same editor mental model

## 10. Non-goals (v1)

- Full CRDT collaborative cursors
- Replacing Nest/Next stack
- Storing prose only in Postgres JSON (files are the product model)
- Keeping the word “project” in API, DB, or UI
- Keeping `ProjectType` as a soft taxonomy (use tags in metadata if needed later)

## 11. Success criteria

- Product language is **document** everywhere (API, DB, UI, i18n)
- Creating a work = creating one markdown document
- Editing = one continuous markdown surface with section separators
- Chapters/notes no longer require dedicated REST resources
- Server writes files; DB holds registry, ACL, and derived indexes
- Stale writes fail closed (`409` + revision)
- Legacy project/chapter/passage/note/poem codepaths deleted after migration
- Web UX feels like a document library + editor, not a typed project dashboard
