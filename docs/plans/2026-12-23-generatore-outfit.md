# Style, weather and colour-aware outfit generation — implementation plan

**Goal:** Styles replace formality; "Cosa mi metto" works for a chosen day with real weather; richer colour rules with a plain-words explanation; keep/swap one garment of a proposal.
**Spec:** docs/specs/2026-12-23-generatore-outfit-design.md
**Branch:** feat/outfit-generator (from feat/shop-categories). Commits English, Conventional Commits, no signature lines.

## Global constraints
- STYLES = streetwear, casual, sport, minimal, elegante (labels Streetwear, Casual, Sport, Minimal, Elegante).
- NEAR: streetwear↔casual, streetwear↔sport, casual↔sport, casual↔minimal, minimal↔elegante. Sport and Elegante never meet.
- Season from temperature: mean of apparent max/min ≥ 22 caldo, 12–22 mezza, < 12 freddo. Month fallback: Jun–Sep caldo, Dec–Feb freddo, else mezza. Forecast horizon 16 days.
- Only the city name leaves the server, to Open-Meteo (geocoding + forecast).

## Review focus
1. A mostly-streetwear wardrobe asked for Minimal still yields proposals (neighbours fill in).
2. Weather service down or city unset: the page still works on the month's season.
3. "Cambia solo questo" on a dress outfit swaps the dress for another dress or for nothing else invalid.
4. Old outfits saved with a formality still list and open, now showing a style.
5. A garment with no styles (never reviewed) is not offered, unless pinned.

### Task 1: Styles in the data
- `shared/domain.ts`: STYLES, STYLE_LABELS, NEAR_STYLES, `stylesMeet(a: Style[], b: Style[])`, CATALOGUE gets `styles` (defaults per category: t-shirt-top/felpe/sneakers/cappelli → streetwear+casual; camicie/polo/maglioni-cardigan/gilet/pantaloni/jeans/shorts/stivali/sandali → casual; giacche → streetwear+casual; cappotti → casual+minimal; blazer/scarpe-eleganti/mocassini/scarpe-tacco → elegante+minimal; tute-sport → sport+streetwear; gonne/vestiti/tute-intere/ballerine → casual+minimal; borse/cinture/occhiali/orologi/sciarpe → casual+minimal+streetwear). `defaultStyles(typeId)`.
- Schema: garments.formality → `styles` (json Style[]), outfits.formality → `style`. Migration with data conversion per spec (casual→casual, smart→minimal, elegante→elegante; + streetwear on Felpe, T-shirt e top, Sneakers, Cappelli e berretti, Tute e sport).
- garmentPatchSchema `styles` (min 1 on confirm); outfits schema `style`. Upload and link import set `styles = defaultStyles(typeId)` when a type is known; patch with a new typeId and empty styles fills defaults.
- Tests: migration conversion (old db trick); defaults on import; confirm requires a style.

### Task 2: Generator by style
- `Occasion = { style, season }`. Candidates: garments whose styles include the style or a neighbour; score + 0.75 per garment with the exact style; every pair of garments must `stylesMeet`; pinned garments always allowed. Blazer heat rule: style elegante or minimal.
- `GenerateOptions.avoid?: string[]` (garment ids never used, for "Cambia solo questo").
- Tests: minimal from a streetwear wardrobe gives proposals; sport-only + elegante-only never together; exact style preferred on equal colours; avoid respected.

### Task 3: Colour rules
- Neutrals: add crema (L > .85, c < .07, h 60–100) and verde oliva (h 95–135, c < .1, L < .6) to `isNeutral`; garments of category Jeans count neutral in scoring.
- Visual weight per slot: intero 1.4, capospalla 1, sopra_strato .9, sopra_base .8, sotto .8, piedi .3, testa .25, accessori .15.
- Rules and outfitRule texts: split complementary ("Complementari divergenti: …"), triad ("Triade: …") with equal intensity else −1; vivid accent (c ≥ .15) on weight ≥ .8 with another accent −1; dark rest (dominant L < .35) + one vivid accent → +1 "Scuro con accento X"; pinned accessory more saturated than the rest +0.5; vivid red + vivid green −3 (never in top proposals); season preference ±0.5 (caldo: light/warm; freddo: dark/muted).
- Tests one per rule, with hex fixtures.

### Task 4: Weather — DROPPED by the owner (2026-12-23); season stays a manual choice, preselected from the month
- `server/utils/weather.ts`: `geocode(name)`, `dayWeather({ lat, lon }, date)` → `{ tMax, tMin, code, source: 'forecast' | 'month' }`, `seasonFor(temp)`, `monthSeason(date)`; fetch injectable; cache 1 h per place+date; timezone Europe/Rome.
- Settings: `city: { name, lat, lon } | null`; PUT with `city: "Ancona"` geocodes (first Italian match, else first), 422 if none.
- `GET /api/weather?date=YYYY-MM-DD` → `{ date, city, tMax, tMin, label, season, source }`.
- Tests with a fake fetch: forecast day, day beyond 16 → month, service error → month, thresholds.

### Task 5: Generate API and UI
- generateSchema `{ style, season, pinned, exclude, avoid, seed }`.
- Settings page: city field with save/feedback.
- GarmentForm/da-rivedere/filters/outfit pages: Stile chips instead of Formalità; defaults from category when the type is picked and no style set.
- occasione.vue: Quando (Oggi, Domani, 5 day names, altra data), weather line with tap-to-override season, Stile chips (remember last in localStorage), Fissa un capo, proposals with rule text; tapping a garment opens Tienilo / Cambia solo questo.
- Browser check on phone size.
