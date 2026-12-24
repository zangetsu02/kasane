# Deploy sul Proxmox

Stato del nodo al 2026-12-23 (`free -m` sull'host): 31,9 GB totali, ~28,8 GB disponibili. Il CT 104 (LLM) non esiste più, quindi la RAM non è un vincolo: si può provare un modello di scontorno più pesante (`REMBG_MODEL=birefnet-general`) se `isnet-general-use` non basta sui capi veri.

Misurato sulla workstation: picco del container rembg ~1,13 GiB su una foto 640×640 con `isnet-general-use`, ~0,4 s a scontorno a modello caldo. Sul nodo (i7-7700, senza GPU) va rimisurato.

## Import da link

Il container `browser` (browserless/chromium) legge le pagine dei negozi per l'import da link. Misurato sulla workstation: ~300 MB in uso, tetto a 1,5 GB, 3–4 s per pagina (Zara, Zalando, ASOS). I negozi possono cambiare le protezioni anti-robot: se succede, l'app risponde "Non sono riuscito a leggere la pagina" e resta il caricamento a mano delle foto. L'app controlla ogni richiesta del browser e rifiuta gli indirizzi di casa, ma non vede tutti i salti di un redirect e non può impedire a un nome di rispondere in modo diverso al browser. Il blocco vero è di rete: il container `browser` sta nella sottorete `172.30.99.0/24` e il CT deve scartare il suo traffico verso la rete di casa. Regola da mettere nel CT (e rendere persistente, per esempio con `iptables-persistent`):

```sh
# Verso la rete di casa (traffico inoltrato): via tutto tranne il traffico interno alla sottorete.
for net in 10.0.0.0/8 172.16.0.0/12 192.168.0.0/16 100.64.0.0/10 169.254.0.0/16; do
  iptables -I DOCKER-USER -s 172.30.99.0/24 -d "$net" -j DROP
done
iptables -I DOCKER-USER -s 172.30.99.0/24 -d 172.30.99.0/24 -j RETURN
# Verso il CT stesso (il gateway 172.30.99.1): al browser non serve niente sull'host.
iptables -I INPUT -s 172.30.99.0/24 -j DROP
```

Questa regola è obbligatoria, non un di più: i controlli dell'app non vedono i redirect delle immagini né come il browser risolve i nomi. Verifica dopo il deploy: `docker compose exec browser curl -m 5 -sI http://192.168.178.165` deve andare in timeout, mentre `docker compose exec browser curl -m 10 -sI https://www.zara.com` deve rispondere.

## Passi

1. CT Debian con Docker (nesting attivo). Rete: IP statico + host route `/32` su `vmbr0`, gateway `192.168.178.165`, **niente DHCP** (vedi le note sul Proxmox solo Wi-Fi).
2. Copiare il repo nel CT e avviare: `docker compose up -d --build`.
3. Tailscale nel CT: `tailscale up`, poi `tailscale serve --bg 3000`. L'app risponde su `https://<nome-ct>.<tailnet>.ts.net`: l'HTTPS serve per installare la PWA.
4. Dal telefono con Tailscale attivo: aprire l'URL, "Aggiungi a schermata Home", caricare una foto e cronometrare da tap a "Da rivedere". Scrivere qui tempo e RSS di rembg.

## Sviluppo locale

- `rembg/.venv/bin/uvicorn app:app --port 8000` (da `rembg/`) e `pnpm dev`: in dev l'app cerca rembg su `localhost:8000`.
- Import da link in dev: `docker run -d --rm --name armadio-browser -p 3333:3000 ghcr.io/browserless/chromium`: l'app lo cerca su `ws://localhost:3333`.
- Test: `pnpm test` e `rembg/.venv/bin/pytest -q -c rembg/pytest.ini --rootdir rembg rembg/tests`.
