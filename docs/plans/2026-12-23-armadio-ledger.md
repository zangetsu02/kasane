# SDD ledger — plan: /home/zangetsu/Workspaces/armadio/docs/plans/2026-12-23-armadio.md
Setup: Ruling: new empty repo — main holds only the docs commit, work on branch feat/mvp — cost if wrong: none, branch can be renamed.
Pre-flight:
- T1→T3/T4/T5: domain constants + useDb/dataDir — consistent.
- T1→T8: blazerTypeIds needs stable builtin type ids. Ruling: builtin type ids are deterministic slugs `<slot>-<label lowercase>` (e.g. `capospalla-blazer`) — cost if wrong: nothing, only ids.
- T3→T4: hasUsableAlpha/normalize/thumbnail/extractColors — consistent.
- T4→T5: enqueue used by retry — consistent.
- T5→T6/T8: GarmentDTO, counts endpoint — consistent (static counts.get.ts before [id]).
- T7→T8: generateOutfits signature, OutfitGarment needs typeId — garments row has typeId — consistent.
Task 1: Ruling: Node 26 image has no corepack — pnpm installed with npm in the Dockerfile — cost if wrong: none.
Task 1: Ruling: Step 7 run with `--no-deps app` because the rembg build context arrives in Task 2 — cost if wrong: none.
Task 1: Ruling: i18n not used, so Italian labels live in shared/domain.ts (SLOT_LABELS etc.) — cost if wrong: none.
Task 1: complete (commits e45976f..02e0435, tests: pnpm test →    Duration  304ms (import 87%, transform 8%, tests 4%, worker 1%))
Task 2: Ruling: fixture is a synthetic shirt-on-fabric JPEG generated with PIL instead of a downloaded CC0 photo — no licence or network needed — cost if wrong: the real-photo quality check moves to the manual steps of Task 6/9.
Task 2: complete (commits 02e0435..be685ec, tests: rembg/.venv/bin/pytest -q -c rembg/pytest.ini --rootdir rembg rembg/tests → 3 passed, 1 warning in 1.59s)
Task 3: Ruling: plan pinned #2a9d8f as verde but its OKLCH hue is 183° (azzurro by the plan's own hue table) — test uses #228b22 (h 143°) for verde; the hue table stays as specified — cost if wrong: teal shows as azzurro in filters.
Task 3: complete (commits be685ec..17173d7, tests: pnpm test →    Duration  446ms (tests 50%, import 45%, transform 4%, worker 1%))
Task 4: Ruling: errors not caused by decoding or rembg (e.g. disk write) end as 'Elaborazione non riuscita' — the plan named only two messages — cost if wrong: none, still status error with retry.
Task 4: complete (commits 17173d7..396448b, tests: pnpm test →    Duration  491ms (import 49%, tests 46%, transform 4%, worker 1%))
Task 5: Ruling: API logic lives in server/utils/garments.ts, tested directly; handlers are thin wrappers using HttpError→createError (two h3 versions installed, so tests don't import h3) — cost if wrong: handler wiring is only smoke-tested via curl.
Task 5: Ruling: `status=review` returns processing + review + error rows (oldest first), because the review page must show drafts in progress and errors to retry — cost if wrong: none.
Task 5: Ruling (fix to Task 4): cutout/thumb file names are versioned (`cutout-<ts36>.webp`) and old ones deleted on re-cut, because /images is served immutable — cost if wrong: none.
Task 5: Ruling: in dev, rembg runs from rembg/.venv on :8000 (compose doesn't publish it, per spec) — cost if wrong: none.
Task 5: complete (commits 396448b..ab66bc6, tests: pnpm test →    Duration  556ms (import 55%, tests 40%, transform 4%, worker 1%))
Task 6: Ruling: UI built with native elements + Tailwind (chips, <select>, <input type=color>, window.confirm); @ui-sdk/vue stays installed but unused because it is headless and these controls need no extra behaviour — cost if wrong: swap later per component.
Task 6: Ruling: app runs as SPA (`ssr: false`) — personal PWA, avoids hydration mismatches with localStorage defaults — cost if wrong: slower first paint, irrelevant behind Tailscale.
Task 6: Ruling: colorFamily maps blue hues with l ≥ 0.72 to azzurro (light-blue shirt showed "Blu") — cost if wrong: filter label only.
Task 6: Ruling: extractColors merges clusters with CIEDE2000 < 10 (one fabric was split into two dots) — cost if wrong: two genuinely close colours collapse into one.
Task 6: Ruling: confirm errors list the missing type together with zod field errors — found in manual check — cost if wrong: none.
Task 6: Ruling: manual check done with 10 synthetic photos via Playwright at 375px (no phone at hand); real-phone check moves to Task 9 — cost if wrong: phone-specific issues (HEIC, camera) surface only then.
Task 6: complete (commits ab66bc6..a127014, tests: pnpm test →    Duration  580ms (import 55%, tests 40%, transform 4%, worker 1%))
Task 7: Ruling: plan's complementary test colours replaced with a pair actually 198° apart (#3a75c4 / #ff8c00); added a test that a 10% trim colour doesn't count as an accent (spec: dominant colour counts most) — cost if wrong: none.
Task 7: Ruling: score weights — all neutral +2, neutrals+1 accent family +3 (+1 tone-on-tone ≥2 garments, spread ≥0.15), complementary pair +2 (−1.5 if on >2 garments), other 2 hues +0.5, ≥3 hues −2 per extra, flat lightness −0.5; accent family = hues within 30°, counted only if total weight ≥0.3 — cost if wrong: tune on real wardrobe.
Task 7: Ruling: ties broken by proposal key so output is deterministic; exclude makes "Altre proposte" move on — cost if wrong: top proposals may look similar (checked in Task 8).
Task 7: complete (commits a127014..ab93a55, tests: pnpm test →    Duration  603ms (import 54%, tests 40%, transform 5%, worker 1%))
Task 8: Ruling: generator picks the final proposals greedily with a 0.75 penalty per garment already shown (manual check: all 5 proposals were the same light-blue/beige/white combo) — cost if wrong: slightly lower-scoring proposals shown for variety.
Task 8: Ruling: all-neutral outfits now score like neutrals + one accent (+3), per spec "neutri + al massimo un colore d'accento"; previous +2 made every proposal include the one accent garment — cost if wrong: fewer accent outfits proposed.
Task 8: Ruling: "Cambia capo" opens the manual builder prefilled (/outfit/nuovo?items=…&from=generated), saving keeps origin 'generated' and the occasion — plan said saved as manual; keeping the occasion is more useful — cost if wrong: origin label only.
Task 8: Ruling: occasion page requires picking exactly one formality and one season (single-select chips) and regenerates on every change — cost if wrong: none.
Task 8: complete (commits ab93a55..823eeea, tests: pnpm test →    Duration  627ms (import 59%, tests 36%, transform 4%, worker 1%))
Task 9: Ruling: @vite-pwa/nuxt dropped — its generated workbox runtime threw at evaluation ("ServiceWorker script evaluation failed") on this Nuxt 4.7 / rolldown stack; replaced by public/manifest.webmanifest + a 50-line public/sw.js (shell, cache-first /images and /_nuxt, network-first /api GET and navigations) registered by app/plugins/sw.client.ts — verified: SW active, Chrome installability only "in-incognito", offline navigation renders the shell — cost if wrong: no update prompt; shell cache name must be bumped by hand if sw.js changes.
Task 9: Ruling: Proxmox free RAM measured at ~28.8 GB available and CT 104 gone, so the plan's RAM worry no longer applies; model stays isnet-general-use until tried on real garments — cost if wrong: none.
Task 9: Steps 2-4 (create CT, Tailscale, phone test) NOT done — creating a container on the user's server needs their go-ahead.
Final review: opus reviewer, verdict "With fixes", 0 critical, 2 important, 6 minor.
Final: fixed rembg received full-size 12 MP photos (OOM risk with overlapping requests) — `sends a downscaled, upright image instead of the full-size photo` RED→GREEN, plus a threading.Lock around inference in rembg/app.py; suite 85/85 + pytest 3/3.
Final: fixed retryGarment accepted ready garments (would drop them from wardrobe and outfits) — `refuses to re-cut a garment that is already in the wardrobe` RED→GREEN, suite 85/85.
Final: minor (deferred): outfit `incomplete` uses outfit_items.slot, stale after a garment's type/slot changes.
Final: minor (deferred): upload body buffered before the 25 MB check; MIME from client, so HEIC with empty type gets 415 at upload.
Final: minor (deferred): deleting a garment while processing leaves orphan image files.
Final: minor (deferred): GET /images/<id> (a folder) returns 500 instead of 404.
Final: minor (deferred): spec's auto name "tipo + colore" when empty not implemented (UI shows type only).
Final: minor (deferred): sw.js never prunes old /_nuxt bundles in shell-v1.
Final: Ruling: "Declined to judge" items (real-phone/HEIC, deploy, backups, auth, score weights, UX polish, 20k sampling) — all are either deferred with the user's knowledge (deploy, phone) or spec non-goals/builder calls already ledgered — cost if wrong: surfaced at deploy.
