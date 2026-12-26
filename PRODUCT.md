# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

One person, the owner, managing their own wardrobe. Single user, no accounts, no sharing. Used equally on the phone (often in front of the real wardrobe, choosing what to wear) and on the PC (loading and organising garments, composing outfits calmly).

## Product Purpose

Digitise a personal wardrobe and answer "cosa mi metto?". Three jobs, in the owner's words:

1. keep track of the clothes they own;
2. build outfits, by hand or proposed by the app from colours;
3. know what to wear for an occasion (formality + season).

Success: loading the whole wardrobe once is painless, and from then on the app is the quickest way to decide an outfit.

## Positioning

A private, self-hosted wardrobe: photos are cut out automatically on the owner's own server, colours are read from the photo, and outfits are proposed by explicit colour rules (neutrals plus at most one accent, tone-on-tone, analogous, one complementary pair), not by an opaque AI.

## Operating Context

- Bulk first run: the owner uploads many photos at once (the whole wardrobe), then confirms drafts one by one in "Da rivedere".
- Photos come from the phone camera or gallery and from the PC; backgrounds are beds, floors, hangers.
- Daily use: pick formality and season, optionally pin a garment ("parti da…"), browse proposals, save or tweak.
- Self-hosted on the owner's own server, reached over the home network or a VPN; installable PWA.

## Capabilities and Constraints

- Slots: Testa, Sopra (base), Strato, Capospalla, Sotto, Piedi, Accessori. Required in every outfit: Sopra, Sotto, Piedi.
- Each garment: type (fixes the slot), 1–3 colours with weights, one or more formality (Casual, Smart, Elegante) and season (Caldo, Mezza stagione, Freddo), optional name and notes.
- Garment states: in elaborazione → da rivedere → nell'armadio; errors can be retried or discarded.
- Outfits: saved manual or generated; an outfit whose garment was deleted shows as "incompleto".
- UI copy in Italian (default) and English, chosen in Settings; URLs stay Italian. Mobile-first, usable at 375 px, also comfortable on desktop.
- Nuxt 4 SPA + Tailwind 4; images are transparent cut-outs (WebP) shown on a neutral ground.
- Product name: Kasane (重ね, "layers"): the Heian art of matching the colours of robes worn one over another, which is what the app does with layers and colour combinations. "Armadio" stays as the name of the wardrobe section.

## Brand Commitments

- Visual reference chosen by the owner (2026-12-23): the way zara.com shows clothes — the category standard played straight, at its craft level. Take its language (garments as the only colour, minimal chrome, large images, small type), never Zara's name, logo, wordmark or typeface.

## Evidence on Hand

No real garment photos yet: the dev database holds synthetic test garments. Do not present them as the owner's wardrobe in any showcase.

## Product Principles

- The clothes are the content: every screen exists to show garments and combinations clearly.
- Loading must stay fast: few taps from photo to confirmed garment, sensible defaults.
- Rules over magic: proposals are explainable and the owner stays in control (pin, swap, save).
- Private by default: nothing leaves the owner's server.
