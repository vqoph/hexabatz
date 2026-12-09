# E2E backlog docs

Layering for tests in this monorepo:

| Layer    | Where                                   | Role                                                                                                                             |
| -------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **Unit** | Colocated `foo.spec.ts` beside `foo.ts` | One module’s exports; mock collaborators. Contract: [`.cursor/rules/unit-testing.mdc`](../../../.cursor/rules/unit-testing.mdc). |
| **E2E**  | `packages/e2e` (Playwright)             | Cross-module, real browser, real pandoc/PDF binaries, live API+DB.                                                               |

These markdown files list **debt / scenarios** that should not grow as Vitest/Jest dumps. They are not a substitute for implementing Playwright coverage.

## Index

| Doc                                                            | Scope                                                                          |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| [`rich-text-editor-backlog.md`](./rich-text-editor-backlog.md) | RTE transversal scenarios (Vitest deletions done; Playwright TBD)              |
| [`web-non-rte-backlog.md`](./web-non-rte-backlog.md)           | Web units outside RichTextEditor (source/CSS greps, dump folders, etc.)        |
| [`codex-backlog.md`](./codex-backlog.md)                       | Codex cross-client parity (core order/views; local rules via platform specs)   |
| [`api-backlog.md`](./api-backlog.md)                           | API Jest units that are greps, real-binary blocks, or multi-module round-trips |
