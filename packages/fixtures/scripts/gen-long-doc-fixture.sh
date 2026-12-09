#!/usr/bin/env bash
# Generate a ~600–750 KiB markdown fixture for long-document editor perf benches,
# plus a notes.json sidecar using the production note system (`[N](note:id)` + records).
#
# Calibration: doc-test-count-char pocket ≈ 1190 chars/page
#   → ~500 pocket pages ≈ 595k chars ≈ 0.58–0.75 MiB depending on UTF-8.
#
# Usage:
#   npm run gen:long-doc --workspace=fixtures
#   ./packages/fixtures/scripts/gen-long-doc-fixture.sh
#   ./packages/fixtures/scripts/gen-long-doc-fixture.sh /path/to/output.md
#
# Defaults: writes corpus/long-doc-500p.md and corpus/long-doc-500p.notes.json
# in this package (FIXTURES_DIR).
#
# Last generated (default out): ~699709 bytes (~683.3 KiB), ~695757 chars,
#   ~584 est. pocket pages, 12 chapter markers, 329 inline note citations.
#   Sidecar: corpus/long-doc-500p.notes.json (329 cited records, no orphans).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT="${1:-$ROOT/corpus/long-doc-500p.md}"
NOTES_OUT="${OUT%.md}.notes.json"

# Target mid of 600–750 KiB (binary KiB = 1024).
TARGET_BYTES=$((680 * 1024))
CHARS_PER_PAGE=1190
CHAPTER_EVERY_BYTES=$((TARGET_BYTES / 12)) # ~12 chapter markers
# Cite roughly every third paragraph so notes run through every chapter.
NOTE_EVERY=3

# Literary prose block (~900 chars ASCII; UTF-8 accents add a few bytes).
# Repeated intentionally so layout density matches continuous narrative.
# Split so citations can sit mid-paragraph (not only at the document end).
PARA_HEAD='The afternoon light slanted across the desk where the manuscript waited, its margins crowded with notes that had outgrown their purpose.'
PARA_TAIL='She turned a page, then another, listening to the hush of the street below and the soft tick of the clock on the mantel. Outside, autumn leaves gathered against the curb; inside, the sentence she needed still refused to arrive. He had written that memory was a kind of weather — changeable, insistent, never quite the same twice — and she believed him, though she would never say so aloud. Somewhere in the next room a kettle began to sing. She set the pen down, rose, and walked to the window, as if the view itself might supply the missing clause.'

mkdir -p "$(dirname "$OUT")"
NOTES_TMP="$(mktemp)"
trap 'rm -f "$NOTES_TMP"' EXIT

{
  printf '%s\n\n' '# Long document perf fixture'
  printf '%s\n\n' 'Generated for ~500 pocket-page editor battery benches. Do not hand-edit; regenerate with npm run gen:long-doc --workspace=fixtures.'
  printf '%s\n\n' '<!-- section: chapter title="Prologue" -->'

  bytes=0
  chapter=1
  next_chapter_at=$CHAPTER_EVERY_BYTES
  para_n=0
  note_n=0
  chapter_note_n=0

  while (( bytes < TARGET_BYTES )); do
    if (( bytes >= next_chapter_at && chapter < 12 )); then
      chapter=$((chapter + 1))
      next_chapter_at=$((next_chapter_at + CHAPTER_EVERY_BYTES))
      chapter_note_n=0
      case $chapter in
        2) title="The Arrival" ;;
        3) title="Letters Unsent" ;;
        4) title="Winter Market" ;;
        5) title="The River Road" ;;
        6) title="A Quiet Accusation" ;;
        7) title="Night Train" ;;
        8) title="Borrowed Time" ;;
        9) title="The Attic Window" ;;
        10) title="Returning Tide" ;;
        11) title="Last Threshold" ;;
        12) title="Epilogue" ;;
        *) title="Chapter ${chapter}" ;;
      esac
      printf '\n<!-- section: chapter title="%s" -->\n\n' "$title"
    fi

    para_n=$((para_n + 1))
    if (( para_n % NOTE_EVERY == 0 )); then
      note_n=$((note_n + 1))
      chapter_note_n=$((chapter_note_n + 1))
      note_id=$(printf 'long-doc-note-%03d' "$note_n")
      printf '%s [%d](note:%s) %s (%d)\n\n' \
        "$PARA_HEAD" "$chapter_note_n" "$note_id" "$PARA_TAIL" "$para_n"
      printf '%s\t%d\t%d\n' "$note_id" "$note_n" "$chapter_note_n" >>"$NOTES_TMP"
      cite_len=$((3 + ${#chapter_note_n} + 15 + ${#note_id}))
    else
      printf '%s %s (%d)\n\n' "$PARA_HEAD" "$PARA_TAIL" "$para_n"
      cite_len=0
    fi
    chunk_len=$((${#PARA_HEAD} + ${#PARA_TAIL} + ${#para_n} + 5 + cite_len))
    bytes=$((bytes + chunk_len))
  done
} >"$OUT"

python3 - "$NOTES_TMP" "$NOTES_OUT" <<'PY'
import json
import sys

ids_path, out_path = sys.argv[1], sys.argv[2]
created = "2026-01-15T10:00:00.000Z"
bodies = [
    "The mantel clock is a recurring timekeeper; later chapters treat it as weather rather than a machine.",
    "Editorial: 'notes that had outgrown their purpose' is the working title of the abandoned preface.",
    "Variant reading in the 1912 galleys: 'the hush of the street' was first 'the hush of the stairs'.",
    "Cross-reference: kettle-song appears whenever a decision is deferred rather than made.",
    "The missing clause is never supplied; the window is a compositional stall, not a view.",
    "Memory-as-weather is quoted from the unnamed correspondent in Letters Unsent.",
    "Leaves against the curb mark the seasonal turn used to pace the twelve chapter breaks.",
    "She believes him 'though she would never say so aloud' — the novel's ethic of withheld speech.",
    "The desk manuscript is the same ledger later recovered in the attic window chapter.",
    "A quiet accusation: the kettle is always in the next room, never in the narrator's hands.",
]

notes = []
with open(ids_path, encoding="utf-8") as handle:
    for line in handle:
        note_id, global_n, chapter_n = line.strip().split("\t")
        n = int(global_n)
        body = bodies[(n - 1) % len(bodies)]
        notes.append(
            {
                "id": note_id,
                "body": f"{body} (citation {n}, chapter mark {chapter_n}.)",
                "createdAt": created,
                "updatedAt": created,
            }
        )

with open(out_path, "w", encoding="utf-8") as handle:
    json.dump({"notes": notes}, handle, indent=2, ensure_ascii=False)
    handle.write("\n")
PY

# Exact stats after write (locale-independent).
char_count=$(wc -m <"$OUT" | tr -d ' ')
byte_count=$(wc -c <"$OUT" | tr -d ' ')
est_pages=$((char_count / CHARS_PER_PAGE))
note_count=$(python3 -c 'import json,sys; print(len(json.load(open(sys.argv[1]))["notes"]))' "$NOTES_OUT")
cite_count=$(grep -cE '\]\(note:long-doc-note-[0-9]+\)' "$OUT" || true)

cat <<EOF
Wrote: $OUT
Bytes: $byte_count ($(awk -v b="$byte_count" 'BEGIN { printf "%.1f KiB", b/1024 }'))
Chars: $char_count
Est. pocket pages (@ ${CHARS_PER_PAGE} chars/page): ~${est_pages}
Notes sidecar: $NOTES_OUT ($note_count records, $cite_count inline [N](note:id) citations)
EOF
