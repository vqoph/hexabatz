# Roadmap

Product plans for upcoming Hexabatz work. Each active item links to a dedicated
plan. Status values: **planned** · **in progress** · **done**.

Engineering backlog (scalability, CI quality, internal refactors) lives in
GitHub Issues rather than long plans in this repo.

## Active plans

| Priority | Plan                                                  | Status  | Depends on | Summary                                                                 |
| -------- | ----------------------------------------------------- | ------- | ---------- | ----------------------------------------------------------------------- |
| 1        | [Spell & grammar checker](./spell-grammar-checker.md) | planned | -          | LanguageTool behind Nest + TipTap decorations (FR/EN) on the web editor |
| 2        | [Public live viewer](./public-live-viewer.md)         | planned | -          | Visitors of a public share link see saves in real time, read-only       |

Decision records: [ADR 0001 — SSE instead of Mercure](../architecture/adr/0001-sse-instead-of-mercure.md).

## Later

- **Multi-user editing** — today one writer holds an edit lease; peers get SSE
  hints and refetch. A future path could add presence, chapter-scoped leases, or
  true concurrent editing (CRDT/OT). Nothing is scheduled; correctness and a
  shared events bus across API instances are prerequisites before any of that.
