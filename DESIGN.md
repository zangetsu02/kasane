---
name: Kasane
description: A private wardrobe shown the way a fashion catalogue shows clothes.
colors:
  ink: "#111111"
  ink-hover: "#333333"
  paper: "#ffffff"
  ground: "#f1f0ed"
  line: "#e6e5e1"
  mute: "#5f5f5f"
  alert: "#b3261e"
  alert-wash: "#fbeeed"
  warn: "#8a5a00"
typography:
  display:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "3rem"
    fontWeight: 300
    lineHeight: 1
    letterSpacing: "0.36em"
  display-compact:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.625rem"
    fontWeight: 300
    lineHeight: 1
    letterSpacing: "0.28em"
  headline:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0.12em"
  body:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
    fontFeature: "\"tnum\""
  label:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 400
    lineHeight: "16px"
    letterSpacing: "0.12em"
rounded:
  none: "0px"
spacing:
  tile-gutter: "2px"
  swatch-gap: "3px"
  page-gutter-mobile: "16px"
  page-gutter-desktop: "40px"
  touch-target: "44px"
  control-gap: "24px"
  container-max: "90rem"
components:
  button:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "0 20px"
    height: "44px"
  button-hover:
    backgroundColor: "{colors.ground}"
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "0 20px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.ink-hover}"
  button-danger:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.alert}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "0 20px"
    height: "44px"
  button-danger-hover:
    backgroundColor: "{colors.alert-wash}"
  text-link:
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    height: "44px"
  choice:
    textColor: "{colors.mute}"
    typography: "{typography.label}"
    height: "44px"
  choice-selected:
    textColor: "{colors.ink}"
  field:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "8px 0"
  garment-tile:
    backgroundColor: "{colors.ground}"
    rounded: "{rounded.none}"
    padding: "11%"
  status-tag:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "0 6px"
---

# Design System: Kasane

## Overview

**Creative North Star: "The Private Catalogue"**

The wardrobe is shown the way a fashion retailer's catalogue shows clothes: large garment tiles on a pale ground, small tracked capitals, and controls that are words rather than boxes. The interface is white paper and black ink. Everything chromatic on screen belongs to a garment, so its real colour reads true in daylight at the wardrobe or under room light at the desk. Light only; there is no dark theme.

Density is low in chrome and high in images. Page titles are wide-tracked light capitals; every other piece of text is either 14px body or the 11px tracked label. Choices, filters, tabs and navigation are underlined words. Black fills are kept for the one primary action on a screen. Corners are square everywhere and the interface casts no shadow. Depth comes from the warm grey ground behind garments, set against white paper; the one exception is the outfit figure, where garments worn by an invisible body sit on a cool studio grey with a soft drop shadow.

The signature move is the density switch on the wardrobe grid (1, 2 or 4 per row on phone; 2, 4 or 6 on desktop). It crossfades through a view transition rather than jumping. The visual reference is the category standard played straight at zara.com's craft level, by the owner's choice. The language is borrowed; Zara's name, logo, wordmark and typeface are not.

**Key Characteristics:**
- Garments are the only colour; the UI is ink on paper.
- Square corners, hairlines, no shadows.
- Two voices: light wide-tracked display capitals and 11px tracked labels.
- Controls are underlined words; black fill marks the primary action.
- 3:4 garment tiles on a warm grey ground, 2px gutters.
- 44px minimum touch targets throughout.

## Colors

An achromatic ink-and-paper palette with one warm grey for garment grounds. The only hues are two signal colours that carry meaning.

### Primary
- **Catalogue Ink** (ink): All text, 1px button outlines, the primary-action fill, field underlines, the focus outline, and text selection (ink background, paper text). Hover on a filled button lifts to **Soft Ink** (ink-hover).

### Neutral
- **White Paper** (paper): The page and every surface that isn't a garment.
- **Garment Ground** (ground): The warm pale grey behind every garment image, upload drop zones, and the hover state of outlined buttons. It sets the garment apart from the white page.
- **Hairline** (line): The top border of the mobile bottom nav, row dividers, the drop-zone hover, and the scrollbar thumb.
- **Muted Grey** (mute): Secondary labels, counts, unselected choices, placeholders, legends. It holds 4.5:1 or better on both paper and ground.

### Signal
- **Error Red** (alert): Validation messages, failed uploads, and the destructive button (red outline and text, with **Error Wash** (alert-wash) on hover). Not used for anything else.
- **Incomplete Amber** (warn): Only for an outfit marked "incompleto", shown as text or as a left rule.

### Named Rules
**The Garments Are the Colour Rule.** No UI element takes a hue except the two signals. Colour swatches next to a garment show that garment's own colours, drawn as 10px squares with a 15% black hairline.

**The Two Signals Rule.** Red means error or destroy. Amber means an incomplete outfit. Neither is used for emphasis, decoration or a brand accent.

## Typography

**Display Font:** Geist Variable (self-hosted via @fontsource-variable/geist; fallback ui-sans-serif, system-ui)
**Body Font:** Geist Variable
**Label Font:** Geist Variable, the same family carried by case and tracking

**Character:** One neutral grotesque used in two registers. Light wide-tracked capitals give titles a catalogue masthead feel. Small tracked capitals do all the operating work. Tabular figures are on globally so counts and fractions line up.

### Hierarchy
- **Display** (300, 1.625rem with 0.28em tracking on phone; 3rem with 0.36em from md; line-height 1; uppercase, balanced): Page titles only, one per page ("Kasane" on the wardrobe, "Cosa mi metto").
- **Headline** (400, 1rem, 0.12em tracking, uppercase): A single object's name on its detail page.
- **Body** (400, 0.875rem): Field values, explanatory sentences, error messages.
- **Label** (400, 11px / 16px, 0.12em tracking, uppercase): Everything else: navigation, buttons, links, filters, choices, captions, section headings, counts, legends.

### Named Rules
**The Two Registers Rule.** Text is display, body or label. No medium or bold weights and no intermediate sizes. Hierarchy comes from case, tracking and muted grey, not weight.

## Layout

Content sits in a centred container capped at 90rem, with 16px side gutters on phone and 40px from md. Mobile-first and usable at 375px. On phone the navigation is a fixed bottom bar (56px tall, safe-area aware), and the page reserves bottom padding for it. From md the navigation moves to the top right of the page. Its order is the owner's day: Armadio · Cosa mi metto · Outfit · Acquisti · Carica; "Da rivedere" lives under Carica, which carries the count of garments waiting.

Garment grids are tight: 2px gutters between 3:4 tiles, so a section reads as one catalogue sheet. The wardrobe is one continuous grid per section (clothing, shoes, accessories); each category is named, with a muted count, over its first tile, so categories share rows instead of leaving half-empty ones. On phone at 4 per row, captions are hidden and only images remain. Detail pages split into an image column and a form column (1.2fr / 1fr, 64px gap) from md. The image is a 4:5 tile that stays pinned while the form scrolls. Proposals on "Cosa mi metto" are a horizontal snap carousel at 82% card width on phone and a 3-to-4 column grid on desktop.

Rows of word-controls are spaced 24px apart (40px on desktop for the filter bar). Every interactive element is at least 44px tall.

## Elevation & Depth

Flat. The interface has no shadows: garments sit on the warm ground (ground), and the ground sits on white paper. The outfit figure is the single exception: on the studio backdrop (`bg-studio`, #e9eaec to #d9dbde) each garment carries a soft drop shadow (0 8px 10px, 14% black) and the figure stands on a radial floor shadow, so an outfit reads as worn. Full-screen dialogs (slot picker, outfit view) dim the page behind them with an ink backdrop.

### Named Rules
**The Flat Sheet Rule.** Surfaces never lift. Hover is a tonal change (opacity 85% on a garment tile, ground or hairline fill on a control), never a shadow or a translate.

## Shapes

Square corners on every element: tiles, buttons, fields, swatches, dialogs, tags. Borders are 1px ink outlines on buttons, 1px ink underlines on fields, and 1px hairlines for dividers. Garment images are contained (never cropped) inside their tile with 11% inner padding, so the cut-out silhouette is the only curve on the page.

## Components

### Buttons
Quiet, exact, labelled in tracked capitals.
- **Shape:** Square (0px), 1px ink border, 44px minimum height, 20px horizontal padding, 8px icon gap.
- **Primary:** Ink fill, paper text. One per screen, for the action that moves the task forward (save, upload the first garments).
- **Default:** Paper with a 1px ink outline. Hover fills with the garment ground.
- **Danger:** Red outline and red text, with the error wash on hover. Only for delete.
- **Disabled:** 40% opacity, not clickable.
- **Focus:** The global 1px ink outline, offset 2px.

### Text Links
Label type with an icon gap of 6px, 44px tall. They underline on hover with a 5px offset. Used for back links (with a 14px arrow), secondary actions in cards ("Salva", "Cambia capo") and "Azzera".

### Choices and Filters
- **Style:** Words, never filled boxes. Unselected are muted grey and turn ink on hover. Selected are ink and underlined with a 5 to 6px offset. Spacing is 24px between words, and each group carries a muted label legend.
- **Filters:** Each filter is a label word with a 12px chevron over a transparent native select. When a value is set, the word becomes that value, underlined.
- **Density switch:** The numbers 1·2·4 or 2·4·6 as 44px square word-buttons. The active number is underlined. Changing density runs a 260ms view-transition crossfade on cubic-bezier(.16, 1, .3, 1), turned off under reduced motion.

### Garment Tile
The core unit. A 3:4 ground-coloured tile holding the cut-out image contained with 11% padding. Below it is a caption row with the name or type in label type on the left and the garment's colour squares on the right. Hover dims the image to 85% opacity. The whole tile is one link.

### Inputs / Fields
- **Style:** No box. A transparent field with a 1px ink bottom border, 8px vertical padding, no horizontal padding, body type, and a muted placeholder.
- **Focus:** The underline thickens to 2px.
- **Error:** A body-size red message directly under the field.

### Navigation
Four label words: Armadio, Carica, Da rivedere, Outfit. The active item is underlined with a 6px offset. On phone it is a fixed bottom bar with a hairline top border, items spread evenly, 56px tall. From md it sits inline at the top right with 32px gaps. A small superscript count beside "Da rivedere" shows garments that are processing, waiting for review, or failed.

### Outfit Stack
An outfit is drawn as one ground panel with its garments stacked from head to feet (testa, capospalla, strato, base, sotto, piedi). The images sit bare on the shared panel with no tile of their own. Accessories go in a narrow column on the right.

### Status Tag
A small ink-filled label with paper text and 6px horizontal padding, placed in a tile corner to mark state (for example "Scelto" in the slot picker). It is a marker, not a control.

## Do's and Don'ts

### Do:
- **Do** let garments carry all colour on screen; keep the UI to ink, paper, ground, hairline and muted grey.
- **Do** set titles in display type and everything operational in 11px tracked capitals.
- **Do** present choices, filters and tabs as underlined words, and keep the ink fill for the single primary action.
- **Do** show garments contained on the warm ground in 3:4 tiles with 2px gutters.
- **Do** keep every interactive element at least 44px tall.
- **Do** keep corners square and surfaces flat.

### Don't:
- **Don't** use colourful chips, pills or rounded cards; this world refuses the generic app card.
- **Don't** use red or amber for anything but errors, destruction and incomplete outfits.
- **Don't** add shadows, lifts or blur to any surface.
- **Don't** add medium or bold weights or extra type sizes to create hierarchy.
- **Don't** crop garments to fill a tile; they are always contained.
- **Don't** use Zara's name, logo, wordmark or typeface.

## Known gaps

- The garment detail page opens straight into the edit form; a read-first view (attributes as quiet text, editing as a deliberate step) is still to do.
- White garments separate weakly from the `#f1f0ed` ground. Check against the first real photos before treating the ground as final.
