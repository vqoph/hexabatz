# E2E backlog: `code.md`

Round-trip golden: [`packages/fixtures/corpus/editor-roundtrip/code.md`](../../fixtures/corpus/editor-roundtrip/code.md).

Seedable copy (CLI / local admin): [`packages/fixtures/corpus/code.md`](../../fixtures/corpus/code.md) (+ optional `code.meta.json`).

```bash
FIXTURE_USER_EMAIL=writer@example.com FIXTURE_USER_PASSWORD='…' \
  FIXTURES_TOKEN=change-me-fixtures-token \
  npm run seed:fixture -- code
```

Playwright scenarios to add:

- Find in document for text inside inline code (visible index parity).
- Fenced block pagination height vs prose (JetBrains Mono 0.9 scale).
- Outline must not list `#` / chapter markers that live inside fences.
