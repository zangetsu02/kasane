# "Acquisti": what to buy to complete the outfits — design

Approved by the owner on 2026-12-23: its own tab in the menu; the suggestions fill the gaps first (styles or seasons with no outfit), then what unlocks the most new outfits. Computed only from the owner's wardrobe; no shop links.

## Approach
The app tries "virtual" garments — a catalogue category in a colour — against the real wardrobe with the same generator and colour rules as "Cosa mi metto", and counts the good outfits each one would make possible.

Alternatives set aside: fixed checklists of "wardrobe essentials" (ignores what the owner already has and their colours); an AI model (against "rules over magic" and "private by default").

## What the page shows
1. **Ti mancano** — for each style × season with no outfit at all: the garments that would complete it (one per missing slot), each with category, colour, and how many outfits the set unlocks. Current season first, then the groups needing fewer purchases.
2. **Ti darebbero più outfit** — up to 5 single purchases, each the best colour for its category, ranked by how many new good outfits (score ≥ 3, the "neutrals and one accent" baseline) they add across the styles and seasons of that category. An example outfit with the owner's garments.

## Rules (builder's calls)
- Candidate categories: a fixed list per slot with their seasons (e.g. coats: cold; sandals: hot), styles from the category defaults, hidden when the gender setting hides the category.
- Candidate colours: neutrals (black, white, grey, navy, beige, brown) plus the accents of the owner's own combinations and a few classics (olive, burgundy, blue).
- Gap colour: the one giving the best outfit score with the owner's garments; ties go to neutrals.
- The virtual garment is style-checked like any garment (it is "kept", not "pinned").
- Accessories and hats are not suggested (they never complete an outfit).
- Results cached in memory until the wardrobe changes.
