# Shop-style categories — implementation plan

**Goal:** Zalando/ASOS-style categories with a men/women/both setting; body slots stay internal; new `intero` slot for dresses and jumpsuits.
**Spec:** docs/specs/2026-12-23-categorie-negozio-design.md
**Branch:** feat/shop-categories (from feat/import-link). Commits English, Conventional Commits, no signature lines.

## Global constraints
- Category list, sections, genders and labels exactly as the spec. Default setting `entrambi`.
- Existing garments keep working: every old builtin type id maps to a new one in the migration.

## Review focus
1. A garment whose category is hidden by the setting still shows its category in the form.
2. An outfit with a dress plus a top or bottom is refused by the API.
3. A pinned dress in "Cosa mi metto" yields proposals without tops/bottoms; a pinned top yields none with dresses.
4. Custom (non-builtin) types survive the migration with a section derived from their slot.
5. The heat + elegant blazer rule still accepts Giacche and Blazer.

### Task 1: Catalogue and migration
- `shared/domain.ts`: add slot `intero` (not required, single); `SECTIONS` abbigliamento/scarpe/accessori with labels; `GENDERS` tutti/uomo/donna; `CATALOGUE` (id, label, section, gender, slot) in spec order; `OLD_TYPE_MAP` old id → new id; `sectionForSlot(slot)`; `GENDER_SETTINGS` uomo/donna/entrambi + `visibleGenders(setting)`.
- Schema: garment_types + `section`, `gender`, `position`; new `settings` table (key pk, value json). Migration generated, then hand-written SQL: insert catalogue, update garments.type_id and slot through the map, delete old builtin types, set section/gender/position for custom types.
- Test (db.test.ts): catalogue rows exist with section/gender/slot; an old garment with `capospalla-blazer` ends up on the new Blazer id; a custom type keeps its row with section from its slot.

### Task 2: Outfit rules with `intero`
- `validateOutfit`: complete with (sopra_base and sotto) or intero, plus piedi; intero together with sopra_base or sotto → `conflicts: ['intero']`, not ok.
- `generateOutfits`: the body is one choice whose options are [top, bottom] pairs or a single intero; pins narrow it (pinned intero → only it; pinned top/bottom → no intero); missing reports sopra_base/sotto only when there is no intero either.
- Tests: validate cases; generate with only dresses + shoes gives proposals; pinned dress; pinned top excludes dresses.

### Task 3: Server
- Settings: `GET/PUT /api/settings` `{ gender }`, zod-validated.
- `/api/garments?typeId=`; type list ordered by section then position, includes section/gender.
- `createType({ label, slot })` derives section, gender `tutti`, position last.
- Blazer ids → new Giacche and Blazer ids. Import `SYNONYMS` → new ids (singulars + women's terms).
- Tests: settings round trip and validation; typeId filter; synonyms for camicia, vestito, gonna, felpa con cappuccio, décolleté.

### Task 4: UI
- `useSettings()` composable; `/impostazioni` page with ChipGroup Uomo/Donna/Entrambi; gear icon link in the Armadio header.
- GarmentForm: optgroups by section, types filtered by setting except the current one; "Nuova categoria" with label + "Dove va nell'outfit".
- GarmentFilters: "Categoria" (typeId) grouped by section. Armadio grouped by category in catalogue order. Detail: brand · category.
- Outfit UI: SLOT_LABELS renamed per spec; builder row "Vestito o tuta"; picking an intero clears top/bottom and vice versa; occasione pin list includes intero.
- Browser check on phone size: settings switch hides/shows women's categories; wardrobe groups; build an outfit with a dress.
