# Import da link Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Paste a shop product link (Zara, Zalando, ASOS, or any page with standard product data), pick one of its photos, and get a garment in "Da rivedere" with name, brand, type and source link already filled in.

**Architecture:** A separate `browser` container (browserless/chromium) is driven over CDP with `playwright-core`. A preview call reads the page, pulls the JSON-LD `Product`, downloads every candidate photo inside the same browser context, and caches them under `dataDir/imports/<previewId>/` for 30 minutes. The confirm call takes `{ previewId, image, name }`, never a URL, and creates the garment through the existing upload path (status `processing`, then rembg queue). Pure parsing, URL safety and type guessing live in their own modules, so they can be tested without a browser.

**Tech Stack:** Nuxt 4 / Nitro, TypeScript, Drizzle + better-sqlite3, vitest, playwright-core (new dependency), ghcr.io/browserless/chromium.

**Spec:** `docs/specs/2026-12-23-import-da-link-design.md`

## Global Constraints

- Branch `feat/import-link`, cut from `feat/redesign`. Commits in English, Conventional Commits, with no `Co-Authored-By` or any other signature line.
- UI copy is in Italian; error messages exactly as in the spec:
  - "Questo non sembra il link di un prodotto"
  - "Non sono riuscito a leggere la pagina. Puoi caricare le foto a mano."
  - "Import da link non disponibile in questo momento"
- Page read timeout 45 s. At most 8 candidate photos. 25 MB per photo, `image/*` only. Preview cache lifetime 30 minutes. One page read at a time.
- The `browser` service runs always, with `mem_limit: 1536m`. It is reached through `NUXT_BROWSER_WS` (runtimeConfig `browserWs`).
- Colours always come from the cutout (existing queue), never from shop text. Imported garments always pass through "Da rivedere".
- No test touches a real shop site.
- Ruling: photos are downloaded at preview time (spec, "Decisioni mie"), so a photo that fails just disappears from the choice; the spec's "Non sono riuscito a scaricare la foto" message is never needed.
- UI follows DESIGN.md: underlined text choices, black or outline buttons, photos on the `#f1f0ed` ground, no colour of its own.
- `name` is capped at 80 characters (existing `garmentPatchSchema` limit).

## Review Focus

1. The shop name is longer than 80 characters. Expected: the import works and the name is cut to 80, so confirming in review doesn't fail. Covered by a Task 5 test.
2. The `previewId` is expired or unknown, or the image index is out of range. Expected: a clear 410 or 404 error, never a crash or a garment with no photo. Covered by Task 5 tests.
3. The JSON-LD has duplicate photos, relative URLs, or `image` given as an object or a string instead of an array. Expected: a clean list of absolute URLs. Covered by Task 2 tests.
4. A pasted link from a shop app's share sheet, where Android puts the URL inside a sentence in `text`. Expected: the URL is found anyway. Covered by a Task 6 test.
5. Two imports started together. Expected: the second waits for the first instead of fighting over the browser. Covered by a Task 4 test.

---

### Task 1: Garment brand and source link columns

**Files:**
- Modify: `server/database/schema.ts` (garments table)
- Create: `server/database/migrations/0002_*.sql` via `pnpm db:generate`
- Test: `test/unit/db.test.ts`

**Interfaces:**
- Produces: `garments.brand: text('brand')` and `garments.sourceUrl: text('source_url')`, both nullable. `GarmentDTO` picks them up automatically through `Row`.

- [ ] **Step 1: Write the failing test**, in `db.test.ts` under the existing migration describe block.

```ts
it('stores brand and source url on a garment', async () => {
  useDb().insert(garments).values({ id: 'g', status: 'review', originalPath: 'g/o.jpg', createdAt: 1, brand: 'ZARA', sourceUrl: 'https://www.zara.com/it/it/x-p1.html' }).run()
  expect(useDb().select().from(garments).get()).toMatchObject({ brand: 'ZARA', sourceUrl: 'https://www.zara.com/it/it/x-p1.html' })
})
```

- [ ] **Step 2: Run** `pnpm vitest run test/unit/db.test.ts`. Expected: FAIL (type error or "no column named brand").
- [ ] **Step 3: Add the two columns to `schema.ts`, then run `pnpm db:generate`.** Check that the generated SQL is two `ALTER TABLE garments ADD` statements.
- [ ] **Step 4: Run** `pnpm vitest run test/unit/db.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: brand and source link on garments`

### Task 2: Product data parsing

**Files:**
- Create: `server/utils/shop.ts`
- Test: `test/unit/shop.test.ts`

**Interfaces:**
- Produces:
  - `type PageData = { url: string, title: string, ogTitle: string | null, ogImage: string | null, ldJson: unknown[] }`
  - `type Product = { name: string, brand: string | null, images: string[] }`
  - `extractProduct(page: PageData): Product | null`
    - Uses the first `@type` containing `Product`, including inside `@graph` and arrays.
    - Takes `brand` as a string or as `.name`.
    - Accepts `image` as a string, an array, or objects with `url`.
    - Resolves URLs against `page.url`, removes duplicates and keeps at most 8.
    - Falls back to `ogTitle` / `ogImage`. Returns `null` when it has no name or no image.
  - `stripBrand(name: string, brand: string | null): string`: removes a leading `"<brand> - "` (case-insensitive) and cuts to 80 characters.
  - `bestImageUrl(u: string): string`: Zara `w=` → `1920`, Zalando `imwidth=` → `1800`; other hosts unchanged.
  - `suggestedIndex(images: string[]): number`: the first Zara image whose path ends in `-p/…` or `-p.jpg`, or the first Zalando URL containing `filter=packshot`; otherwise 0.
  - `guessTypeId(name: string, types: { id: string, label: string }[]): string | null`
    - Compares lowercase, accent-stripped text against the type labels plus `SYNONYMS: Record<string, string>` (synonym → builtin type id, e.g. `'maglietta': 'sopra_base-t-shirt'`, `'sneakers': 'piedi-sneakers'`, `'jeans': 'sotto-jeans'`, `'camicia': 'sopra_base-camicia'`).
    - Matches whole words; the longest match wins. Take the ids from `BUILTIN_TYPES` / `builtinTypeId`.

- [ ] **Step 1: Write the failing tests.** Build the fixtures from the real data seen on 2026-12-23 (spec, "Cosa abbiamo verificato"):

```ts
const zara: PageData = { url: 'https://www.zara.com/it/it/camicia-a-quadri-effetto-sovrapposizione-p07200308.html', title: 'CAMICIA A QUADRI EFFETTO SOVRAPPOSIZIONE - Verde | ZARA Italia / Italy', ogTitle: null, ogImage: null,
  ldJson: [{ '@type': 'Product', name: 'CAMICIA A QUADRI EFFETTO SOVRAPPOSIZIONE', brand: 'ZARA', image: ['https://static.zara.net/a/07200308500-a1/07200308500-a1.jpg?w=560', 'https://static.zara.net/a/07200308500-p/07200308500-p.jpg?w=560', 'https://static.zara.net/a/07200308500-a1/07200308500-a1.jpg?w=560'] }] }

it('reads a Zara product and dedupes photos', () => {
  expect(extractProduct(zara)).toEqual({ name: 'CAMICIA A QUADRI EFFETTO SOVRAPPOSIZIONE', brand: 'ZARA', images: [
    'https://static.zara.net/a/07200308500-a1/07200308500-a1.jpg?w=560', 'https://static.zara.net/a/07200308500-p/07200308500-p.jpg?w=560'] })
})
it('reads brand objects, image objects and @graph', () => {
  expect(extractProduct({ ...zara, ldJson: [{ '@graph': [{ '@type': 'WebPage' }, { '@type': ['Product'], name: 'Camicia', brand: { name: 'JJ Rebel' }, image: { url: '/img/1.jpg' } }] }] }))
    .toEqual({ name: 'Camicia', brand: 'JJ Rebel', images: ['https://www.zara.com/img/1.jpg'] })
})
it('falls back to open graph', () => {
  expect(extractProduct({ ...zara, ldJson: [], ogTitle: 'JJ Rebel - Camicia elegante blu chiaro | ASOS', ogImage: 'https://images.asos-media.com/products/x/208985714-1' }))
    .toEqual({ name: 'JJ Rebel - Camicia elegante blu chiaro | ASOS', brand: null, images: ['https://images.asos-media.com/products/x/208985714-1'] })
})
it('returns null without a name or an image', () => { expect(extractProduct({ ...zara, ldJson: [{ '@type': 'Product', name: 'X' }] })).toBeNull() })
it('keeps at most 8 photos', () => { expect(extractProduct({ ...zara, ldJson: [{ '@type': 'Product', name: 'X', image: Array.from({ length: 12 }, (_, i) => `https://a.b/${i}.jpg`) }] })!.images).toHaveLength(8) })
it('strips a leading brand and caps at 80 chars', () => {
  expect(stripBrand('JJ Rebel - Camicia elegante blu chiaro', 'JJ Rebel')).toBe('Camicia elegante blu chiaro')
  expect(stripBrand('x'.repeat(120), null)).toHaveLength(80)
})
it('asks for large images', () => {
  expect(bestImageUrl('https://static.zara.net/a/p.jpg?ts=1&w=560')).toBe('https://static.zara.net/a/p.jpg?ts=1&w=1920')
  expect(bestImageUrl('https://img01.ztat.net/a/b.jpg?imwidth=200&filter=packshot')).toBe('https://img01.ztat.net/a/b.jpg?imwidth=1800&filter=packshot')
})
it('suggests the garment-only photo', () => {
  expect(suggestedIndex(extractProduct(zara)!.images)).toBe(1)
  expect(suggestedIndex(['https://img01.ztat.net/a.jpg?imwidth=200', 'https://img01.ztat.net/b.jpg?imwidth=200&filter=packshot'])).toBe(1)
  expect(suggestedIndex(['https://images.asos-media.com/p/1'])).toBe(0)
})
it('guesses the type from the name', () => {
  const types = [{ id: 'sopra_base-camicia', label: 'Camicia' }, { id: 'piedi-sneakers', label: 'Sneakers' }, { id: 'sotto-jeans', label: 'Jeans' }]
  expect(guessTypeId('CAMICIA A QUADRI EFFETTO SOVRAPPOSIZIONE', types)).toBe('sopra_base-camicia')
  expect(guessTypeId('GEL-NYC UNISEX - Sneakers basse - white/feather grey', types)).toBe('piedi-sneakers')
  expect(guessTypeId('Cappotto in lana', types)).toBeNull()
})
```

- [ ] **Step 2: Run** `pnpm vitest run test/unit/shop.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** the five functions and `SYNONYMS` in `server/utils/shop.ts`. Use the `URL` API to resolve and rewrite query parameters.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat: parse shop product data`

### Task 3: Public-URL guard

**Files:**
- Create: `server/utils/safe-url.ts`
- Test: `test/unit/safe-url.test.ts`

**Interfaces:**
- Produces:
  - `isPrivateAddress(ip: string): boolean` covers IPv4 10/8, 172.16/12, 192.168/16, 127/8, 169.254/16, 100.64/10 (Tailscale CGNAT) and 0.0.0.0, plus IPv6 `::1`, `fc00::/7`, `fe80::/10` and IPv4-mapped forms of all of these.
  - `type Lookup = (host: string) => Promise<string[]>` defaults to `dns.promises.lookup(host, { all: true })` mapped to addresses.
  - `assertPublicUrl(raw: string, lookup?: Lookup): Promise<URL>` throws `HttpError(400, 'Questo non sembra il link di un prodotto')` on:
    - a scheme other than `https:`;
    - an unparsable URL;
    - `localhost`;
    - an IP-literal host;
    - any resolved address that is private;
    - a lookup failure.
  - `isPublicHost(host: string, lookup?: Lookup): Promise<boolean>` is the same check without throwing, cached per host for the process lifetime. Task 4 uses it on every browser request.

- [ ] **Step 1: Write the failing tests**:
  - `rejects http, localhost, IP literals and garbage`: `'http://www.zara.com/x'`, `'https://localhost/x'`, `'https://192.168.178.165/x'`, `'https://[::1]/x'` and `'non è un link'` all reject with status 400 and the exact message.
  - `rejects a public name that resolves to a private address`: lookup returns `['10.0.0.5']`, so it rejects.
  - `accepts a public shop link`: lookup returns `['23.45.67.89']`, so it resolves to a `URL` whose `hostname` is `'www.zara.com'`.
  - `isPrivateAddress`: true for `'100.101.1.2'`, `'::ffff:192.168.1.1'` and `'fe80::1'`; false for `'8.8.8.8'`.
- [ ] **Step 2: Run** `pnpm vitest run test/unit/safe-url.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** using `node:net` `isIP` and plain CIDR arithmetic; no new dependency.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat: refuse links that point at the home network`

### Task 4: Browser page reader

**Files:**
- Create: `server/utils/browser.ts`
- Modify: `nuxt.config.ts` (runtimeConfig `browserWs: 'ws://localhost:3333'` // NUXT_BROWSER_WS), `package.json` (add `playwright-core`)
- Test: `test/unit/browser.test.ts`

**Interfaces:**
- Consumes:
  - `PageData`, `Product`, `extractProduct` and `bestImageUrl` from Task 2;
  - `isPublicHost` from Task 3.
- Produces:
  - `type Photo = { data: Buffer, type: string }`
  - `type ReadResult = { product: Product, photos: (Photo | null)[] }`, where `photos[i]` belongs to `product.images[i]` and is `null` when its download failed or was refused.
  - `type BrowserDeps = { connect: () => Promise<Browser>, isPublicHost: (host: string) => Promise<boolean> }`
  - `readProductPage(url: URL, deps?: BrowserDeps): Promise<ReadResult>`, which throws `HttpError`:
    - `HttpError(503, 'Import da link non disponibile in questo momento')` when connecting fails;
    - `HttpError(422, 'Non sono riuscito a leggere la pagina. Puoi caricare le foto a mano.')` on timeout, on `extractProduct` returning `null`, or when every photo failed.

  Behaviour:
  - Opens a context with locale `it-IT`, a desktop Chrome user agent and a 1366x900 viewport.
  - `context.route('**/*')` aborts every request whose host fails `isPublicHost`.
  - Navigates with `waitUntil: 'domcontentloaded'`, then waits up to 5 s for `script[type="application/ld+json"]` and gives the page 2 s more.
  - Collects `PageData` with `page.evaluate`, parsing each ld+json block and skipping invalid ones.
  - Downloads each `bestImageUrl(image)` with `context.request.get`, keeping only `image/*` up to 25 MB.
  - Closes the context in `finally`, all within 45 s overall.
  - Calls are serialized by a module-level promise chain, the same pattern as `server/utils/queue.ts`.
  - The default `connect` is `chromium.connectOverCDP(runtimeConfig.browserWs)`. One browser connection is reused and reconnects if it was closed.

- [ ] **Step 1: Write the failing tests** with a fake `connect` that returns a minimal object. Its `newContext()` yields `route`, `newPage().goto/waitForSelector/waitForTimeout/evaluate`, `request.get` and `close`. Use `vi.fn` and resolve `evaluate` to a `PageData` fixture.
  - `reads the product and downloads its photos`: returns two image responses (`image/jpeg`), so `photos` has 2 non-null entries and `product.name` is set.
  - `drops photos that are not images`: the second response has `content-type: text/html`, so `photos[1]` is `null`.
  - `fails with the read message when the page has no product`: `evaluate` resolves to a page with no ld+json, no og tags, so it rejects with status 422 and the exact message.
  - `fails with 503 when the browser is down`: `connect` rejects, so it rejects with status 503.
  - `closes the context even on failure`: the `close` spy is called once.
  - `serializes concurrent reads` (Review Focus 5): two calls with a `goto` that waits on a deferred promise; the second `newContext` happens only after the first `close`.
  - `blocks requests to private hosts`: grab the route handler passed to `context.route`, call it with a fake route whose `request().url()` is `'https://router.lan/x'` and with `isPublicHost` resolving to false, then check `route.abort` was called.
- [ ] **Step 2: Run** `pnpm vitest run test/unit/browser.test.ts`. Expected: FAIL.
- [ ] **Step 3: Run `pnpm add playwright-core`**, add `browserWs` to runtimeConfig, then implement `readProductPage`.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Manual check against the real container** (not part of the suite): `docker run -d --rm --name armadio-browser -p 3333:3000 ghcr.io/browserless/chromium`, then a one-off script calling `readProductPage(new URL('https://www.zalando.it/asics-sportstyle-gel-nyc-unisex-sneakers-basse-whitefeather-grey-a0h15o08w-a11.html'))`. Expected: a name containing "GEL-NYC" and at least one non-null photo.
- [ ] **Step 6: Commit** `feat: read product pages through a remote browser`

### Task 5: Preview cache, import and API

**Files:**
- Create: `server/utils/imports.ts`, `server/api/import/preview.post.ts`, `server/api/import/index.post.ts`, `server/routes/imports/[id]/[file].get.ts`
- Test: `test/unit/imports.test.ts`

**Interfaces:**
- Consumes:
  - `readProductPage`, `ReadResult` (Task 4);
  - `assertPublicUrl` (Task 3);
  - `stripBrand`, `suggestedIndex`, `guessTypeId` (Task 2);
  - `writeImage`, `dataDir`, `enqueue`, `garments`, `garmentTypes`, `HttpError`, `toHttp`.
- Produces:
  - `type Preview = { previewId: string, name: string, brand: string | null, images: string[], suggested: number }`. `images` are local URLs `/imports/<previewId>/<i>.<ext>`, holding only the photos that downloaded. `suggested` is re-indexed onto that list.
  - `createPreview(rawUrl: string, read?: (u: URL) => Promise<ReadResult>, lookup?: Lookup): Promise<Preview>`
    - Writes the photos and `meta.json` (`{ url, name, brand, files: string[], createdAt }`) into `join(dataDir(), 'imports', previewId)`.
    - Prunes preview folders older than 30 minutes first (`pruneImports(): Promise<void>`, also called once at boot from `server/plugins/queue.ts`).
    - `previewId` is `randomUUID()`.
  - `confirmImport(body: unknown): Promise<{ id: string }>`
    - Validates with zod: `{ previewId: uuid, image: int ≥ 0, name: string trim max 80 nullable optional }`.
    - Errors:
      - `HttpError(410, 'L’anteprima è scaduta: incolla di nuovo il link')` when the folder is missing or older than 30 minutes;
      - `HttpError(404, 'Foto non trovata')` for an out-of-range index;
      - `HttpError(422, …)` for an invalid body.
    - On success:
      - copies the chosen file with `writeImage(id, 'original.<ext>', …)`;
      - inserts `{ status: 'processing', name: (body.name ?? meta.name).slice(0, 80), brand, sourceUrl: meta.url, typeId, slot, originalPath, createdAt }`, where `typeId` is the `guessTypeId` result against all `garment_types` and `slot` is that type's slot;
      - calls `enqueue(id)` and deletes the preview folder.
  - Endpoints:
    - `POST /api/import/preview` takes `{ url }` and returns `Preview`;
    - `POST /api/import` takes `{ previewId, image, name? }` and returns `201 { id }`;
    - both go through `toHttp`.
  - `GET /imports/<id>/<file>` serves a cached photo with the right content type. It uses the same path-traversal guard as `server/routes/images/[...path].get.ts`, and returns 404 for a folder or a missing file.

- [ ] **Step 1: Write the failing tests**, using `useTempData()`, a fake `read` returning two JPEG photos (`await solid(40, 40, [200,0,0,255]).jpeg().toBuffer()`) and a lookup returning a public IP:
  - `creates a preview with local photo urls and the suggested photo`: the fake product has Zara-style images with `-p` second. Expect `images` to have length 2, each to match `/^\/imports\/[0-9a-f-]+\/\d\.jpg$/`, and `suggested === 1`.
  - `leaves out photos that failed to download`: the photos are `[null, photo]`, so `images` has length 1 and `suggested === 0`.
  - `imports the chosen photo as a processing garment with name, brand, type and source`: after `confirmImport({ previewId, image: 1 })` the garments row has `status: 'processing'`, `brand: 'ZARA'`, `sourceUrl` equal to the pasted URL, `typeId: 'sopra_base-camicia'`, `slot: 'sopra_base'`, and the preview folder no longer exists. Stub the queue with `vi.mock('../../server/utils/queue', () => ({ enqueue: vi.fn() }))`.
  - `caps a long shop name at 80 characters` (Review Focus 1): a 120-character product name gives a stored `name.length === 80`.
  - `refuses an expired preview with 410` (Review Focus 2): rewrite `meta.json` `createdAt` to 31 minutes ago, so it rejects with 410.
  - `refuses an unknown preview with 410 and a bad index with 404` (Review Focus 2).
  - `rejects a private link before reading`: the lookup returns `['192.168.1.2']`, so it rejects with 400 and `read` was never called.
- [ ] **Step 2: Run** `pnpm vitest run test/unit/imports.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `imports.ts`, the two API handlers and the image route.
- [ ] **Step 4: Run** `pnpm test`. Expected: the whole suite passes.
- [ ] **Step 5: Commit** `feat: import a garment from a product preview`

### Task 6: Link import in the UI, share target, shop link on the garment

**Files:**
- Create: `shared/share.ts`, `app/components/LinkImport.vue`
- Modify:
  - `app/pages/carica.vue`: `LinkImport` above the photo tiles, plus auto-start from `?url=` / `?text=`;
  - `public/manifest.webmanifest`: `"share_target": { "action": "/carica", "method": "GET", "params": { "title": "title", "text": "text", "url": "url" } }`;
  - `app/pages/capi/[id].vue`: brand under the name, and a `link`-style "Vedi nel negozio" anchor with `target="_blank" rel="noopener"` when `sourceUrl` is set;
  - `public/sw.js`: the shell must keep handling `/carica?…` (check the cache key ignores the query).
- Test: `test/unit/share.test.ts`

**Interfaces:**
- Consumes: `Preview` and the two endpoints from Task 5.
- Produces: `sharedUrl(query: Record<string, unknown>): string | null`. It returns `query.url` if it is an http(s) URL, otherwise the first `https?://\S+` inside `query.text` or `query.title`, otherwise `null`.

- [ ] **Step 1: Write the failing test** (Review Focus 4):

```ts
it('finds the link in a share sheet sentence', () => {
  expect(sharedUrl({ text: 'Guarda questo articolo su Zalando https://www.zalando.it/x-a11.html' })).toBe('https://www.zalando.it/x-a11.html')
  expect(sharedUrl({ url: 'https://www.asos.com/it/prd/1' })).toBe('https://www.asos.com/it/prd/1')
  expect(sharedUrl({ text: 'niente link qui' })).toBeNull()
})
```

- [ ] **Step 2: Run** `pnpm vitest run test/unit/share.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `sharedUrl`, then `LinkImport.vue`, with these states:
  - **Idle**: a `field` input (placeholder "Incolla il link del capo") and an `Importa` button.
  - **Reading**: "Leggo la pagina…" with the Loader2 spinner and the button disabled.
  - **Chosen**: the name and brand as labels; the photos in a horizontal row of 3:4 tiles on the ground, with the selected one marked by an ink "Scelta" tag and `aria-pressed`, and the suggested one preselected; a "Nome" field prefilled with the read name; an `Aggiungi` primary button and an "Annulla" link.
  - **Error**: the server message in `text-alert`, with the input kept.
  - **Done**: after `Aggiungi`, reset to idle, refresh `useCounts()`, and show "Aggiunto. Lo trovi in “Da rivedere”." with a link to `/da-rivedere`.

  In `carica.vue`, on mount, call `sharedUrl(route.query)`. If it returns a link, prefill the input and start the import.
- [ ] **Step 4: Run** `pnpm test`. Expected: PASS.
- [ ] **Step 5: Check in the browser** with `pnpm dev`, the browser container from Task 4 and rembg running. Paste the Zalando link from Task 4 at 390x844:
  - the packshot photo is preselected;
  - Aggiungi gives a garment in Da rivedere, whose name has no "ASICS SportStyle -" prefix, whose type is Sneakers, and whose detail page shows "Vedi nel negozio";
  - `/carica?text=Guarda%20https%3A%2F%2Fwww.zalando.it%2F…` starts the import by itself;
  - an `http://192.168.1.1` link shows "Questo non sembra il link di un prodotto";
  - no console errors.
- [ ] **Step 6: Commit** `feat: paste or share a product link to add a garment`

### Task 7: Compose service and deploy notes

**Files:**
- Modify: `compose.yaml`, `deploy/README.md`

**Interfaces:**
- Consumes: `NUXT_BROWSER_WS` (Task 4).

- [ ] **Step 1: Add the `browser` service to `compose.yaml`**:
  - image `ghcr.io/browserless/chromium`;
  - `mem_limit: 1536m`, `restart: unless-stopped`;
  - no published port;
  - environment `CONCURRENT=1`, `TIMEOUT=60000`.

  For `app`, add `NUXT_BROWSER_WS: ws://browser:3000` and `depends_on: [rembg, browser]`.
- [ ] **Step 2: Verify** `docker compose config` exits 0. Then `docker compose up -d --build` and a preview call from inside the network (`docker compose exec app node -e "fetch('http://localhost:3000/api/import/preview',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({url:'<zalando link>'})}).then(r=>r.json()).then(j=>console.log(j.name, j.images.length))"`). Expected: the name and a count of at least 1. Then `docker compose down`.
- [ ] **Step 3: Update `deploy/README.md`** with:
  - the new container and its RAM (about 300 MB in use, 1.5 GB cap);
  - that the shops may change their protections, which shows up as "Non sono riuscito a leggere la pagina";
  - local dev: `docker run -d --rm --name armadio-browser -p 3333:3000 ghcr.io/browserless/chromium`.
- [ ] **Step 4: Commit** `chore: browser service for link import`
