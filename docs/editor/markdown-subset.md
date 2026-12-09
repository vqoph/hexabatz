# Editor markdown subset

Shared contract for the dual-mode WYSIWYG editors (web TipTap + iOS native).  
Document **body** remains a plain markdown string. **Notes** are stored in a separate `notes.json` sidecar on the server. **Bibliography** (citations) uses a distinct CSL-JSON sidecar — not `notes.json`.

Status: frozen for V1 (plus Pandoc-like pack below).

## Canonical subset (document body)

| Element        | Markdown canonical                    | Round-trip notes                                                               |
| -------------- | ------------------------------------- | ------------------------------------------------------------------------------ |
| Bold           | `**text**`                            | Prefer `**`; do not emit `__`                                                  |
| Italic         | `*text*`                              | Prefer `*`; avoid lone `_` when ambiguous                                      |
| Inline code    | `` `text` ``                          | JetBrains Mono; content literal; non-empty, single line                        |
| Fenced code    | ` ``` ` … ` ``` `                     | JetBrains Mono; literal body; optional lang tag on opening fence               |
| Headings       | `#` / `##` / `###`                    | H1–H3 only; do not emit H4+                                                    |
| Unordered list | `- item`                              | One nesting level in V1                                                        |
| Ordered list   | `1. item`                             | One nesting level in V1; numbering may normalize                               |
| Dialogue       | `— line`                              | Em dash (tiret cadratin). `--- line` is accepted on parse and rewritten as `—` |
| Link           | `[label](url)`                        | `http`, `https`, `mailto`, `tel`                                               |
| Note link      | `[N](note:ID)`                        | Inline reference to a sidecar note; `N` is display number within scope         |
| Blockquote     | `> quote`                             | Single-level quotes in V1                                                      |
| Chapter marker | `<!-- section: chapter title="…" -->` | Atomic line; title in double quotes                                            |
| Hard break     | `\` at EOL (or TipTap hardBreak)      | Poetry / forced line breaks                                                    |

### Pandoc-like pack (document body)

Canonical wire matches Pandoc Markdown extensions. Parse order for `~` / `~~` follows Pandoc: strikethrough (`~~…~~`) before subscript (`~…~`).

| Feature       | Markdown canonical             | Round-trip notes                                    |
| ------------- | ------------------------------ | --------------------------------------------------- |
| Superscript   | `^text^`                       | Pandoc superscript                                  |
| Subscript     | `~text~`                       | After strikethrough in the tokenizer                |
| Strikethrough | `~~text~~`                     | Pandoc / GFM strike                                 |
| Small caps    | `[text]{.smallcaps}`           | Pandoc bracketed span                               |
| Underline     | `[text]{.underline}`           | Pandoc bracketed span                               |
| Inline math   | `$…$`                          | Pandoc TeX math                                     |
| Display math  | `$$…$$`                        | Pandoc TeX math                                     |
| Citation      | `[@key]` / `[@key, p. 42]`     | Pandoc citation; locator optional                   |
| Bibliography  | Sidecar CSL-JSON (not in body) | Distinct from `notes.json`; export via `--citeproc` |

**Tables are out of scope** (no pipe tables, no grid tables).

### Emphasis edge cases (V1)

Parse order: inline code before emphasis (markers inside `` `…` `` stay literal).

| Input        | Result                                         |
| ------------ | ---------------------------------------------- |
| `***text***` | Bold + italic                                  |
| `**text**`   | Bold (inner non-empty)                         |
| `****`       | Literal (empty `**` does not match)            |
| `*text*`     | Italic (non-empty, no newline, not `**`)       |
| `_text_`     | Italic when `_` not beside ASCII alphanumerics |
| `a_b_c`      | Literal underscores (word-internal)            |
| `**a_b**`    | Bold; underscore is content                    |

Shared matchers live in `packages/core` (`markdown_subset/inline_delims`). Find, plain preview, measure, and `parse_inline_spans` must stay aligned; conformance tests in `packages/core/tests/inline_grammar_conformance.rs` guard drift. Document outline skips ATX / chapter markers inside fenced code blocks.

### Out of scope (V1)

Tables, images, task lists, nested lists deeper than one level, MDX, free HTML (except chapter comment markers above), GFM footnotes live in the editor, marks inside note bodies, and the rest of Pandoc (definition lists, etc.).

## Convertibility (Pandoc)

Body content that uses the Pandoc-like pack is **Pandoc-native**: export/import via Pandoc Markdown → DOCX / LaTeX / HTML / EPUB for those constructs without Hexabatz-specific preprocessing.

Hexabatz idioms are **not** Pandoc-native as stored; the document-exchange codec bridges them:

| Element                          | Pandoc raw?  | Notes                                    |
| -------------------------------- | ------------ | ---------------------------------------- |
| Marks / spans / math / `[@cite]` | Yes          | Standard Pandoc extensions               |
| Tables                           | Out of scope | —                                        |
| `[N](note:id)`                   | No as-is     | Bridge via `toFootnotesMarkdown` (notes) |
| Chapter markers                  | No as-is     | Bridge → ATX H1 on exchange              |

### Citations vs notes

|           | Notes                         | Citations                  |
| --------- | ----------------------------- | -------------------------- |
| Role      | Author annotation             | Bibliographic reference    |
| Body wire | `[N](note:id)`                | `[@key]` / `[@key, p. 42]` |
| Sidecar   | `notes.json`                  | Bibliography CSL-JSON      |
| Export    | → footnotes (exchange bridge) | Pandoc `--citeproc`        |

Do not conflate the two sidecars or treat `[@key]` as a note link.

## Notes sidecar

Notes are **not** embedded in the document body. Each document has `notes.json`:

```json
{
  "notes": [
    {
      "id": "uuid",
      "body": "markdown subset",
      "createdAt": "2026-01-01T00:00:00Z",
      "updatedAt": "2026-01-01T00:00:00Z"
    }
  ]
}
```

Notes are **cited footnotes only** — every note id must appear as a `[N](note:id)` link in the body. Ideas and lore live in the Codex (`codex.json`), not in `notes.json`.

### Note body subset

| Element        | Markdown canonical   | Round-trip notes                           |
| -------------- | -------------------- | ------------------------------------------ |
| Bold           | `**text**`           | Prefer `**`; do not emit `__`              |
| Italic         | `*text*`             | Prefer `*`; avoid lone `_` when ambiguous  |
| Unordered list | `- item`             | One nesting level                          |
| Ordered list   | `1. item`            | One nesting level; numbering may normalize |
| Paragraph      | blank-line separated | Plain prose blocks                         |

Out of scope for note bodies: headings, links (including `note:`), blockquotes, dialogue, chapter markers, code, tables, images, and the Pandoc-like pack (sup/sub/strike/spans/math/citations).

- Notes are ordered by the position of their first link in the document.
- Display numbers in `[N](note:id)` are recalculated per scope (document or chapter).
- Web editing: dual-mode (visual TipTap + source markdown) in the note panel; endnotes and PDF render the subset above.

## Bibliography sidecar

Citations in the body (`[@key]`) resolve against a **bibliography** sidecar in CSL-JSON form, separate from `notes.json`. Fixture samples use a sibling `*.biblio.json` (e.g. `pandoc-citations.biblio.json`). Export uses Pandoc citeproc; notes export remains the existing footnotes bridge.

## Examples

### Note link in prose

```markdown
The harbor was quiet [1](note:a1b2c3d4-e5f6-7890-abcd-ef1234567890).
```

### Chapter marker

```markdown
<!-- section: chapter title="Departure" -->

Prose after the break.
```

### Dialogue

Canonical form uses an em dash (tiret cadratin). Three hyphens are accepted and rewritten:

```markdown
— Who is there?

— A friend, she said.
```

```markdown
--- Who is there?
```

### Pandoc-like marks and math

```markdown
E = mc^2^ and H~2~O; ~~draft~~ kept for history.

[Small Caps]{.smallcaps} and [underlined]{.underline}.

Inline $E = mc^2$ and display:

$$
\int_0^1 x^2 \, dx
$$
```

### Citation (bibliography sidecar)

```markdown
See Smith [@smith2020, p. 42] for the harbor ledger.
```

## Golden fixtures

Path: [`packages/fixtures/corpus/editor-roundtrip/`](../packages/fixtures/corpus/editor-roundtrip/)

Notes-specific fixture: [`packages/fixtures/corpus/note-links.md`](../packages/fixtures/corpus/note-links.md)

| File                           | Covers                                        |
| ------------------------------ | --------------------------------------------- |
| `minimal.md`                   | Paragraph + bold + italic                     |
| `code.md`                      | Inline + fenced code, literals, note link     |
| `headings-lists.md`            | H1–H3, unordered + ordered lists              |
| `links-quotes.md`              | Links + blockquotes                           |
| `dialogue.md`                  | Dialogue lines (`—` / `---`)                  |
| `chapter-note.md`              | Chapter marker + ATX heading                  |
| `mixed.md`                     | Combined subset + note link                   |
| `pandoc-sup-sub-strike.md`     | `^2^`, `H~2~O`, `~~draft~~`                   |
| `pandoc-spans.md`              | `{.smallcaps}`, `{.underline}`                |
| `pandoc-math.md`               | `$E = mc^2$` + `$$…$$`                        |
| `pandoc-citations.md`          | `[@smith2020]`, locator                       |
| `pandoc-citations.biblio.json` | Minimal CSL-JSON bibliography sidecar         |
| `pandoc-mixed.md`              | Short article: math + cite + note coexistence |

## Outline compatibility

`parseDocumentOutline` in `packages/shared` treats:

- ATX headings `#`–`######` as outline headings
- `<!-- section: chapter title="…" -->` as `type: 'section'`

Note lists are derived from `resolveDocumentNotes(body, notes)` — not from inline markers.
