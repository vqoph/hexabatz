#!/usr/bin/env python3
"""Generate a short annotated book fixture (< 50 pocket pages) with real notes.

Writes markdown body + notes.json sidecar using the production note system:
inline `[N](note:id)` citations and DocumentNoteRecord rows — never `[^1]`,
HTML <sup>, or handmade footnote prose.

Usage:
  npm run gen:short-book-notes --workspace=fixtures
  python3 packages/fixtures/scripts/gen-short-book-notes-fixture.py
  python3 packages/fixtures/scripts/gen-short-book-notes-fixture.py /path/to/output.md
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

CHARS_PER_PAGE = 1190
TARGET_MIN_CHARS = 28 * CHARS_PER_PAGE  # ~28 pocket pages
TARGET_MAX_CHARS = 45 * CHARS_PER_PAGE  # stay clearly under 50
STAMP = "2026-01-15T10:00:00.000Z"

CHAPTERS = [
    {
        "title": "Prologue",
        "heading": "The first page of the ledger",
        "opening": (
            "Before the harbor had a name on any chart that mattered, the ledger "
            "was already older than the men who kept it. Its spine had split, "
            "and the split had been sewn with sail thread. Clara turned the "
            "cover as if it might still be warm from another hand."
        ),
    },
    {
        "title": "Fog on the Quay",
        "heading": "Low tide, uncounted",
        "opening": (
            "Fog came in as a second tide, filling the gaps between hulls and "
            "the gaps between names. The quay lamps made pale coins of the wet "
            "stone. Clara walked the length of the pier twice before she "
            "admitted she was looking for a boat that would not dock."
        ),
    },
    {
        "title": "The Letter",
        "heading": "An envelope that would not stay shut",
        "opening": (
            "The letter arrived in a packet of invoices, as if the post had "
            "decided it was only another debt. The seal was cracked. The ink "
            "had bled at the descenders. She read it standing up, which was "
            "how she read every message she did not yet trust."
        ),
    },
    {
        "title": "Winter Market",
        "heading": "Stalls under the clock tower",
        "opening": (
            "Winter made a market of everything that could be sold quickly: "
            "wool, oranges, rumor. The clock tower skipped a minute when the "
            "wind hit it from the east. Clara bought nothing and left with "
            "her pockets heavier than before."
        ),
    },
    {
        "title": "The Unsent Reply",
        "heading": "Drafts in the desk well",
        "opening": (
            "She wrote three replies and burned two. The third she folded into "
            "the ledger, between a list of barrels and a list of names that "
            "had been crossed out twice. An unsent letter, she told herself, "
            "is still a kind of sending."
        ),
    },
    {
        "title": "Last Tide",
        "heading": "What the water keeps",
        "opening": (
            "On the last morning the fog thinned enough to show the bar. The "
            "ledger lay open to a blank page that had never been blank. Clara "
            "closed it, then opened it again, as if the harbor might have "
            "written something while she looked away."
        ),
    },
]

PARAGRAPHS = [
    (
        "The warehouse behind the custom house still smelled of tar and wet "
        "rope. Clerks moved like they were counting a debt they could not "
        "name. Clara copied a column of figures and felt the day settle into "
        "the grain of the desk."
    ),
    (
        "A boy from the packet office brought news that was already old: a "
        "mast sighted, a mast lost, a name repeated until it meant weather. "
        "She gave him a coin and kept the rest of the sentence to herself."
    ),
    (
        "At noon the bells disagreed with the clock, and for a minute the "
        "town lived in two hours at once. Shopkeepers argued without raising "
        "their voices. Clara preferred the argument; it proved someone was "
        "still keeping time on purpose."
    ),
    (
        "She ate bread standing at the window that faced the channel. Ships "
        "came in light and left heavy, or the other way around, and she could "
        "never decide which motion looked more like leaving."
    ),
    (
        "In the evening the lamps along the mole were lit from the far end "
        "inward, a habit nobody could explain. Clara walked that line as if "
        "it were a sentence she was still punctuating."
    ),
    (
        "Rain found the same leak in the counting-house roof it had found in "
        "October. A tin cup caught the drip. The sound was small and official, "
        "like a stamp that would not dry."
    ),
    (
        "A captain she did not like asked for credit in a voice trained on "
        "other rooms. She refused him kindly, which he took for hope. Kindness, "
        "here, was a way of closing a door without slamming it."
    ),
    (
        "The ledger used two inks: brown for cargo, black for people. When the "
        "inks mixed, the page looked like a bruise. Clara never mixed them, "
        "though her hand wanted to."
    ),
    (
        "Night came early and stayed. Someone practiced a fiddle behind the "
        "net sheds, stopping each time a dog barked. The tune never finished, "
        "and that unfinishedness felt like the town's true anthem."
    ),
    (
        "She dreamed of a blank page that filled itself with tide marks. In "
        "the morning the marks were gone, but her thumb still remembered the "
        "edge of the paper, rough as salt."
    ),
    (
        "A woman from the upper street sold oranges as if they were letters "
        "that had to be delivered warm. Clara bought one and did not eat it. "
        "The peel later marked a page she was afraid to lose."
    ),
    (
        "The harbor master claimed the fog had a schedule. Nobody believed "
        "him, which was why they kept asking. Clara wrote the claim in the "
        "margin and did not initial it."
    ),
]

NOTE_BODIES = [
    "Harbor usage: 'ledger' names both the account book and the timber shelf under the quay stones.",
    "Editorial: sail thread repairs on the spine date the copy after the 1888 winter storm.",
    "Clara's refusal to sit while reading is attested in three later letters; standing is vigilance, not haste.",
    "Fog-as-second-tide is a local metaphor; inland editions flatten it to 'mist'.",
    "Quay lamps as 'pale coins' echoes the custom-house wages paid in worn silver.",
    "The boat that will not dock is never named; drafts called it the Swallow, then struck the name.",
    "Invoices as camouflage for private mail: a documented practice on this packet line.",
    "Descenders bleeding in damp holds — the paper stock is the cheaper coastal lot.",
    "Winter market oranges arrive from the south only in crates marked for the infirmary.",
    "The clock tower's skipped minute is mechanical, not symbolic, though the novel uses both.",
    "Heavier pockets after buying nothing: rumor as a physical remainder.",
    "Burned replies: ash was kept in a tobacco tin labeled 'returned'.",
    "Names crossed out twice follow the port's rule for the missing, not the dead.",
    "An unsent letter as sending: the book's ethic of withheld speech.",
    "The bar at last tide is the sandbar, not a tavern — a frequent misreading.",
    "The blank page that was never blank: offset ink from the previous leaf.",
    "Tar and wet rope: the warehouse was a sail loft until the custom house annexed it.",
    "Figures that settle into desk grain: Clara's hand is heavier on debit columns.",
    "Packet-office news is always late; the delay is the true message.",
    "Two hours at once: the harbor kept solar time after the railway switched.",
    "Ships light and heavy: ballast records survive in the municipal annex.",
    "Lamps lit from the far end: a fire-watch order after the mole fire of '91.",
    "The tin cup under the leak was entered as office equipment in 1886.",
    "Kindness as a closed door: Clara's credit policy is written on the flyleaf.",
    "Brown ink for cargo, black for people — a clerk's invention later treated as law.",
    "The unfinished fiddle tune is 'The Returning Tide', stopped before the refrain.",
    "Tide marks on paper: a compositors' joke about foxing, reused as dream logic.",
    "Orange peel as a bookmark appears in the fair copy and two proofs.",
    "Fog with a schedule: the harbor master's log actually lists 'thick' by the hour.",
    "Margin claims left unsigned are Clara's way of storing doubt.",
]


def cite(chapter_n: int, note_id: str) -> str:
    return f"[{chapter_n}](note:{note_id})"


def main() -> None:
    root = Path(__file__).resolve().parent.parent
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else root / "corpus" / "short-book-notes.md"
    notes_out = out.with_name(out.stem + ".notes.json")

    notes: list[dict[str, object]] = []
    parts: list[str] = [
        "# The Harbor Ledger",
        "",
        "An annotated short book fixture for the integrated note system. "
        "Do not hand-edit; regenerate with npm run gen:short-book-notes --workspace=fixtures.",
        "",
    ]

    global_n = 0
    paragraph_index = 0

    for chapter_index, chapter in enumerate(CHAPTERS):
        chapter_note_n = 0
        parts.append(f'<!-- section: chapter title="{chapter["title"]}" -->')
        parts.append("")
        parts.append(f"## {chapter['heading']}")
        parts.append("")

        def add_note(body: str) -> str:
            nonlocal global_n, chapter_note_n
            global_n += 1
            chapter_note_n += 1
            note_id = f"harbor-note-{global_n:03d}"
            notes.append(
                {
                    "id": note_id,
                    "body": body,
                    "createdAt": STAMP,
                    "updatedAt": STAMP,
                }
            )
            return cite(chapter_note_n, note_id)

        opening = chapter["opening"]
        # Two citations in the opening: after first sentence, and at the end.
        first, _, rest = opening.partition(". ")
        n1 = add_note(NOTE_BODIES[global_n % len(NOTE_BODIES)])
        n2 = add_note(NOTE_BODIES[(global_n + 3) % len(NOTE_BODIES)])
        parts.append(f"{first}. {n1} {rest} {n2}")
        parts.append("")

        # Dense body: several paragraphs, each with 1–2 real note citations.
        for extra in range(22):
            paragraph_index += 1
            base = PARAGRAPHS[paragraph_index % len(PARAGRAPHS)]
            sentences = [s.strip() for s in base.split(".") if s.strip()]
            n_mid = add_note(
                f"{NOTE_BODIES[global_n % len(NOTE_BODIES)]} "
                f"Chapter {chapter['title']}, passage {extra + 1}."
            )
            if extra % 2 == 0 and len(sentences) >= 2:
                n_end = add_note(
                    f"{NOTE_BODIES[(global_n + 7) % len(NOTE_BODIES)]} "
                    f"Second mark in {chapter['title']}."
                )
                rebuilt = f"{sentences[0]}. {n_mid} {'. '.join(sentences[1:])}. {n_end}"
            else:
                rebuilt = f"{sentences[0]}. {n_mid} {'. '.join(sentences[1:])}."
            parts.append(rebuilt)
            parts.append("")

        if chapter_index == 1:
            parts.append("## Names the fog keeps")
            parts.append("")
            n_section = add_note(
                "Section break: 'Names the fog keeps' groups the quay's unofficial roll."
            )
            parts.append(
                "She listed the boats the way other people listed relatives, "
                f"a genealogy of absences. {n_section} The fog made every "
                "name sound borrowed."
            )
            parts.append("")
        elif chapter_index == 3:
            parts.append("## Credit and rumor")
            parts.append("")
            n_section = add_note(
                "Winter Market's second movement: credit is a weather report."
            )
            parts.append(
                "Rumor moved faster than coin. A stallholder could be solvent "
                f"at breakfast and a story by dusk. {n_section} Clara wrote "
                "neither down until both had cooled."
            )
            parts.append("")

        # Re-cite the chapter's first note once, as production docs often do.
        first_id = f"harbor-note-{(global_n - chapter_note_n + 1):03d}"
        parts.append(
            f"She returned, later, to the same thought {cite(1, first_id)} "
            "as if repetition might make a harbor keep its promises."
        )
        parts.append("")

    markdown = "\n".join(parts).rstrip() + "\n"
    char_count = len(markdown)
    if char_count < TARGET_MIN_CHARS:
        raise SystemExit(
            f"short-book fixture too short: {char_count} chars "
            f"(min {TARGET_MIN_CHARS} ≈ 28 pages)"
        )
    if char_count > TARGET_MAX_CHARS:
        raise SystemExit(
            f"short-book fixture too long: {char_count} chars "
            f"(max {TARGET_MAX_CHARS} ≈ 45 pages)"
        )

    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(markdown, encoding="utf-8")
    notes_out.write_text(
        json.dumps({"notes": notes}, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )

    est_pages = char_count // CHARS_PER_PAGE
    cite_count = markdown.count("](note:")
    print(f"Wrote: {out}")
    print(f"Chars: {char_count}")
    print(f"Est. pocket pages (@ {CHARS_PER_PAGE} chars/page): ~{est_pages}")
    print(
        f"Notes sidecar: {notes_out} "
        f"({len(notes)} records, {cite_count} inline [N](note:id) citations)"
    )


if __name__ == "__main__":
    main()
