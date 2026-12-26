# Kasane

A private, self-hosted wardrobe. Photograph your clothes, and Kasane cuts each one out, reads its colours and proposes outfits by explicit colour rules (neutrals plus one accent, tone-on-tone, analogous, one complementary pair) instead of an opaque model.

![What to wear: five outfit proposals for streetwear in cold weather, each drawn as a figure from the cut-out garments](docs/images/what-to-wear.webp)

<table>
  <tr>
    <td><img src="docs/images/demo.gif" alt="Demo on a phone: open a garment from the wardrobe, go back, browse outfit proposals and open one full screen" width="220"></td>
    <td><img src="docs/images/wardrobe.webp" alt="The wardrobe, grouped by category" width="220"></td>
    <td><img src="docs/images/garment.webp" alt="A garment's page with its category and colours" width="220"></td>
    <td><img src="docs/images/outfit-full-screen.webp" alt="An outfit proposal full screen, ready to save" width="220"></td>
  </tr>
</table>

- **Cutouts on your own server**: a small Python service runs [rembg](https://github.com/danielgatis/rembg); no photo leaves the machine.
- **Outfits by rules you can switch**: formality, season, colour pairings and layering rules are settings, not a black box.
- **Import from a shop link**: paste a product page and Kasane fetches the photos through a sandboxed headless browser.
- **Installable PWA**, mobile first, in Italian and English.

## Stack

Nuxt 4 (client-only SPA) with Nitro, SQLite through Drizzle, Tailwind 4, `@nuxtjs/i18n`; a FastAPI service for rembg; [browserless](https://github.com/browserless/browserless) Chromium for link imports.

```
app/       pages, components, composables
server/    API routes, upload queue, database
shared/    outfit generation and scoring, shared types
rembg/     background-removal service (Python)
i18n/      Italian and English copy
```

## Run it with Docker

```sh
docker compose up -d --build
```

The app listens on port 3000 and keeps its database and photos in the `armadio_data` volume. Put it behind a reverse proxy with HTTPS if you want to install it as a PWA on a phone.

There is no login: Kasane is meant for one person on a private network. Do not expose it to the internet.

### Cut the shop browser off from your network

The `browser` container opens pages chosen by the user. The app rejects private addresses, but it cannot see every redirect or how the browser resolves names, so the real barrier is the firewall. The container lives in `172.30.99.0/24`; on the Docker host, drop its traffic to private ranges and to the host itself, allowing DNS to your resolver:

```sh
for net in 10.0.0.0/8 172.16.0.0/12 192.168.0.0/16 100.64.0.0/10 169.254.0.0/16; do
  iptables -I DOCKER-USER -s 172.30.99.0/24 -d "$net" -j DROP
done
iptables -I DOCKER-USER -s 172.30.99.0/24 -d 172.30.99.0/24 -j RETURN
iptables -I DOCKER-USER -s 172.30.99.0/24 -d <your-dns-server> -p udp --dport 53 -j RETURN
iptables -I INPUT -s 172.30.99.0/24 -j DROP
```

Make the rules persistent (for example with `iptables-persistent`). Check: from the `browser` container a request to your router must time out, while a public shop must answer.

### Resources

rembg runs two models (a clothes model with a general fallback) and needs about 3 GB of memory. On a CPU-only server a cutout takes around 40 seconds; the queue waits up to three minutes.

## Develop

```sh
pnpm install
cd rembg && python -m venv .venv && .venv/bin/pip install -r requirements.txt -r requirements-dev.txt && cd ..
rembg/.venv/bin/uvicorn --app-dir rembg app:app --port 8000   # cutouts
docker run -d --rm -p 3333:3000 ghcr.io/browserless/chromium   # link import, optional
pnpm dev
```

In development the app looks for rembg on `localhost:8000` and the browser on `ws://localhost:3333`; override them with `NUXT_REMBG_URL`, `NUXT_BROWSER_WS` and `NUXT_DATA_DIR`.

```sh
pnpm test          # unit tests
pnpm lint
pnpm typecheck
rembg/.venv/bin/pytest -q -c rembg/pytest.ini --rootdir rembg rembg/tests
```

`PRODUCT.md` describes who the app is for and what it must do; `DESIGN.md` the visual system.

## License

MIT, see `LICENSE`.
