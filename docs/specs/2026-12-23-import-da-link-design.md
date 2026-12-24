# Import di un capo da link — design

Data: 2026-12-23. Stato: da approvare. Controllo del costruttore fatto; scelte mie segnate sotto "Decisioni mie".

## Perché

Il proprietario compra spesso online (Zara, Zalando, ASOS). Fotografare capi già comprati è lavoro inutile: deve bastare incollare il link del prodotto perché il capo entri in Armadio con nome e foto, da confermare in "Da rivedere" come le foto caricate a mano.

## Obiettivi

- Incollare un link di prodotto, da PC o telefono, e ottenere un capo in "Da rivedere" con nome e foto già presi dalla pagina.
- Scegliere la foto giusta: quella del solo capo quando il negozio ce l'ha.
- Funzionare con Zara, Zalando e ASOS; con altri negozi provarci con i dati standard della pagina.
- Quando la pagina non si legge, dirlo chiaramente e lasciare la strada del caricamento a mano.

## Non obiettivi

- Prezzi, taglie, ordini, storico acquisti.
- Importare tutti gli ordini in blocco o leggere le email di conferma.
- Estensione del browser per il PC: si valuta dopo, se i blocchi dei negozi rendono il link inaffidabile.

## Anti-obiettivi

- Un capo importato che salta "Da rivedere": il controllo umano resta, come per le foto.
- Usare il colore scritto dal negozio al posto di quello misurato sullo scontorno: i colori dell'outfit devono venire tutti dallo stesso metodo.

## Cosa abbiamo verificato (2026-12-23)

- Una richiesta semplice dal server viene bloccata: Zara risponde con un controllo anti-robot, Zalando con 403, ASOS non risponde.
- Chromium headless con un user agent normale passa su tutti e tre. Le pagine prodotto hanno un blocco `application/ld+json` di tipo `Product` con `name`, `brand` e `image` (4 foto su Zara e Zalando, 1 su ASOS); Zalando ha anche `color`. Il titolo della pagina Zara contiene il colore ("… - Verde | ZARA").
- Lo stesso test, ripetuto nel container browserless/chromium che andrà in produzione (connessione CDP), passa su tutti e tre i negozi e usa circa 300 MB di RAM. L'IP di casa è lo stesso del Proxmox.
- Foto del solo capo: su Zara l'immagine con suffisso `-p` (prodotto), su Zalando quella con `filter=packshot`. ASOS ha di norma foto indossate.

## Approcci considerati

1. **Il server legge la pagina con un browser vero** (scelto). Funziona da PC e da telefono con lo stesso gesto, incollare il link. Rischio: i negozi possono cambiare le protezioni e bloccarlo; lo si gestisce con un errore chiaro e il caricamento a mano.
2. **Pulsante nel browser del PC** che legge la pagina già aperta. È il più affidabile, perché il negozio non può bloccarlo, ma è scomodo sul telefono, dove il proprietario usa l'app quanto il PC. Rimandato.
3. **Richiesta HTTP semplice dal server.** Scartato: bloccato da tutti e tre i negozi.

Il proprietario ha scelto l'approccio 1, con il caricamento a mano come ripiego.

## Come funziona

### Flusso

1. In **Carica**, sopra le foto, c'è un campo "Incolla il link del capo" con il pulsante "Importa".
2. Il server apre il link nel browser headless (timeout 45 s) e restituisce nome, marca e foto candidate. Mentre aspetta, la pagina mostra "Leggo la pagina…".
3. La pagina mostra le foto candidate in fila, con preselezionata quella del solo capo, e il nome letto. L'utente tocca la foto da usare e conferma con "Aggiungi".
4. Il server crea il capo come un caricamento normale con la foto scelta, con stato `processing`, accodato a rembg. In più salva `name`, `brand`, `sourceUrl` e, se riesce a indovinarlo, `typeId`.
5. Il capo arriva in **Da rivedere** con nome e tipo già compilati. Colori, formalità e stagione si confermano come sempre. I colori vengono dallo scontorno, non dal testo del negozio.

### Lettura della pagina (server)

- Un servizio browser a parte nel compose (`browser`, immagine browserless/chromium), raggiunto con `playwright-core` via `connectOverCDP` all'indirizzo in `NUXT_BROWSER_WS`. Si tiene fuori Chromium dall'immagine dell'app, sullo stesso schema di rembg. In sviluppo lo stesso container gira in locale con Docker.
- Contesto con locale `it-IT`, user agent desktop normale, attesa del caricamento più qualche secondo per il JavaScript.
- Dati: si cerca il primo `Product` nei JSON-LD della pagina (anche dentro `@graph`). Si legge `name`, `brand` (stringa o `.name`) e `image` (stringa, array, oggetti con `url`). Se mancano, si ripiega su `og:title` e `og:image`. Le foto si deduplicano e se ne tengono al massimo 8.
- La foto preselezionata è la prima che corrisponde alla regola del negozio (Zara `-p`, Zalando `packshot`); se nessuna corrisponde, la prima della lista. Le URL si portano alla risoluzione grande dove il negozio la espone come parametro (Zara `w=1920`, Zalando `imwidth=1800`).
- Le foto candidate si scaricano tutte già in anteprima, nello stesso contesto del browser (`page.request`), che ha i cookie della visita: anche le CDN possono rifiutare richieste nude. Si accettano solo `image/*`, con il limite di 25 MB che vale già per il caricamento; le foto che non si scaricano spariscono dalla scelta. Il contesto si chiude subito dopo, quindi la scelta dell'utente non tiene occupato il browser.
- Le foto scaricate restano in una cartella temporanea dentro la cartella dati, sotto un id di anteprima casuale, per 30 minuti. "Aggiungi" manda l'id di anteprima e l'indice della foto, mai un URL: il server usa solo file che ha già scaricato lui. Le anteprime scadute si cancellano all'avvio e a ogni nuova anteprima.
- Una lettura alla volta: le richieste in più aspettano in fila.
- Nel compose il servizio `browser` ha `mem_limit: 1536m` e gira sempre, come rembg. Il Proxmox ha circa 28 GB liberi.

### Indovinare il tipo

Si confronta il nome letto (minuscolo, senza accenti) con le etichette dei tipi esistenti (`garment_types.label`, builtin e personalizzati) e con un piccolo dizionario di sinonimi (es. "sneakers basse" → Sneakers, "jeans" → Jeans, "t-shirt"/"maglietta" → T-shirt, "camicia" → Camicia). Vince la corrispondenza più lunga. Se nessuna corrisponde, `typeId` resta vuoto e lo sceglie l'utente in revisione, come oggi.

### Sicurezza

Il server apre URL scelti da chi usa l'app. L'app vive dietro Tailscale ed è usata dal solo proprietario. Si accettano comunque solo URL `https://` con nome host pubblico. Si rifiutano `localhost`, gli IP letterali e i nomi che risolvono verso indirizzi privati, di loopback o link-local. Lo stesso controllo vale per ogni richiesta che fa il browser, risorse della pagina, websocket e download delle foto: un intercettore (`context.route`) risolve il nome host, con cache dei soli esiti positivi, e blocca le richieste verso la rete di casa; i service worker sono disattivati. L'intercettore non vede i salti intermedi di un redirect (verificato su browserless), quindi si controlla anche la pagina d'arrivo. Il blocco che regge davvero è di rete: il container del browser sta in una sottorete propria e il firewall del CT scarta il suo traffico verso gli indirizzi privati (vedi `deploy/README.md`).

### Dati

- Nuove colonne `garments.source_url` e `garments.brand` (testo, facoltative), in una sola migrazione.
- Nel dettaglio del capo, sotto il nome, compaiono la marca, se c'è, e il link "Vedi nel negozio", se c'è `sourceUrl`.
- Il nome del capo è quello letto dal negozio senza la marca (ASOS e Zalando la mettono in testa al titolo), modificabile in revisione.

### Condivisione dal telefono

Nel manifest della PWA si aggiunge `share_target` (GET verso `/carica?url=…`). Su Android, con l'app installata, "Condividi → Armadio" apre Carica col link già incollato e avvia l'import. Su iPhone il sistema non lo supporta: lì si incolla il link a mano.

### Errori, con messaggi in italiano nell'interfaccia

- Link non valido o non `https` → "Questo non sembra il link di un prodotto".
- Pagina non letta (timeout, blocco, nessun dato) → "Non sono riuscito a leggere la pagina. Puoi caricare le foto a mano." Il campo resta compilato per riprovare.
- Nessuna foto trovata → stesso messaggio.
- Download della foto fallito → "Non sono riuscito a scaricare la foto", e si può sceglierne un'altra.
- Servizio browser spento → "Import da link non disponibile in questo momento".

## Vincoli

- Stack esistente: Nuxt 4, Nitro, SQLite/Drizzle, coda in-process, rembg. Nessuna AI.
- L'interfaccia segue DESIGN.md: testo a link sottolineato, pulsanti neri o con bordo, foto su fondo `#f1f0ed`.
- I test non devono toccare i siti veri: l'estrazione dei dati si testa su HTML salvati (fixture) e su oggetti JSON-LD costruiti a mano.

## Lasciato a chi costruisce

- La forma esatta delle API: io propongo `POST /api/import/preview` { url } → { previewId, name, brand, images: [url dell'anteprima locale], suggested } e `POST /api/import` { previewId, image: indice, name } → { id }.
- Android condivide il link a volte in `url` e a volte dentro `text`: va preso da tutti e due.
- Quanti secondi aspettare il JavaScript dopo il caricamento, entro il timeout di 45 s.
- Il layout preciso della scelta della foto in Carica, nei limiti di DESIGN.md.

## Decisioni mie (dal controllo del costruttore)

- Le foto si scaricano in anteprima e si tengono in una cache temporanea, invece di tenere aperto il browser o riaprire la pagina. Costa qualche MB di disco, ma evita un secondo passaggio che può essere bloccato e chiude il buco di sicurezza sull'URL della foto.
- Il controllo sulla rete di casa vale per tutte le richieste del browser, non solo per il link incollato.
- La marca si salva in una colonna sua.
