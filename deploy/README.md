# Deploy sul Proxmox

Stato del nodo al 2026-12-23 (`free -m` sull'host): 31,9 GB totali, ~28,8 GB disponibili. Il CT 104 (LLM) non esiste più, quindi la RAM non è un vincolo: si può provare un modello di scontorno più pesante (`REMBG_MODEL=birefnet-general`) se `isnet-general-use` non basta sui capi veri.

Misurato sulla workstation: picco del container rembg ~1,13 GiB su una foto 640×640 con `isnet-general-use`, ~0,4 s a scontorno a modello caldo. Sul nodo (i7-7700, senza GPU) va rimisurato.

## Passi

1. CT Debian con Docker (nesting attivo). Rete: IP statico + host route `/32` su `vmbr0`, gateway `192.168.178.165`, **niente DHCP** (vedi le note sul Proxmox solo Wi-Fi).
2. Copiare il repo nel CT e avviare: `docker compose up -d --build`.
3. Tailscale nel CT: `tailscale up`, poi `tailscale serve --bg 3000`. L'app risponde su `https://<nome-ct>.<tailnet>.ts.net`: l'HTTPS serve per installare la PWA.
4. Dal telefono con Tailscale attivo: aprire l'URL, "Aggiungi a schermata Home", caricare una foto e cronometrare da tap a "Da rivedere". Scrivere qui tempo e RSS di rembg.

## Sviluppo locale

- `rembg/.venv/bin/uvicorn app:app --port 8000` (da `rembg/`) e `pnpm dev`: in dev l'app cerca rembg su `localhost:8000`.
- Test: `pnpm test` e `rembg/.venv/bin/pytest -q -c rembg/pytest.ini --rootdir rembg rembg/tests`.
