# Armadio digitale — design

Data: 2026-12-23 · Stato: bozza da approvare

## Perché

Voglio digitalizzare il mio armadio per tre cose:

1. **Tenere traccia** dei vestiti che ho.
2. **Fare outfit**, a mano o facendomeli proporre dall'app in base ai colori.
3. **Sapere cosa mettermi per un'occasione.**

È un'app personale, per un solo utente. Si usa dal PC e dal telefono, con lo stesso armadio su entrambi.

## Obiettivi

- Carico una foto di un capo (anche con lo sfondo) e l'app lo scontorna da sola. Se è un PNG già scontornato, lo lascia com'è.
- Posso caricare **tante foto insieme**: all'inizio carico tutto l'armadio, quindi il caricamento multiplo serve fin dal primo rilascio.
- Ogni capo ha slot, tipo, colori, formalità e stagione.
- Sfoglio e filtro l'armadio per slot, colore, formalità e stagione.
- Compongo outfit a mano (un capo per slot) e li salvo.
- Chiedo un outfit per un'occasione (formalità + stagione) e l'app ne propone alcuni abbinati per colore. Posso rigenerarli e salvare quelli che mi piacciono.
- Funziona come app installabile sul telefono (PWA), e posso scattare la foto direttamente dalla fotocamera.

## Non-obiettivi (fuori dal primo giro)

- AI/LLM per gli outfit (si potrà aggiungere dopo con l'LLM locale del homelab).
- Meteo, calendario, storico di cosa ho indossato, statistiche d'uso.
- Più utenti, condivisione, login.
- Accesso pubblico da internet (si accede da casa o via Tailscale).
- Editor a pennello per ritoccare lo scontorno.
- App nativa per desktop o telefono.
- Backup automatici (si aggiungono prima dell'uso vero).

## Anti-obiettivi (sarebbe un fallimento anche se funziona)

- Caricare un capo è una seccatura: troppi campi o troppa attesa. Deve bastare foto → conferma, con i campi già compilati dove possibile.
- Il generatore propone combinazioni assurde: due capi nello stesso slot singolo, un piumino con la stagione "caldo", cinque colori accesi insieme.
- Perdo le foto o l'armadio.

## Vincoli

- Gira sul mio Proxmox, in un container o in una VM, con Docker Compose.
- Si deve usare comodamente dal telefono: layout mobile-first, foto da fotocamera.
- Lo stack è Nuxt, che conosco già (vedi UnoFinance).

## Approcci considerati

| | Descrizione | Pro | Contro |
|---|---|---|---|
| A | Tutto nel browser: PWA con dati in IndexedDB e scontorno in WASM | Niente server, funziona offline | Un armadio separato per ogni dispositivo; scontorno lento sul telefono |
| **B (scelto)** | PWA Nuxt + server sul homelab: database, foto e scontorno lato server | Un solo armadio su PC e telefono; scontorno veloce e preciso | Il server deve essere raggiungibile (fuori casa: Tailscale) |
| — | App nativa desktop/mobile | — | Troppo lavoro per un'app personale |

Scelta B: per usare lo stesso armadio da PC e telefono serve un server, e lo scontorno, che è il primo passo di ogni caricamento, deve essere veloce. Il VPS Dokploy è escluso perché è condiviso e qui ci vanno foto personali.

## Modello del dominio

### Slot

| Slot | Esempi | Cardinalità in un outfit |
|---|---|---|
| Testa | cappello, berretto, cappellino | 0–1 |
| Sopra — base | t-shirt, camicia, polo, canotta | 1 (obbligatorio) |
| Sopra — strato | maglione, felpa, cardigan, gilet | 0–1 |
| Capospalla | giacca, blazer, cappotto, piumino | 0–1 |
| Sotto | pantaloni, jeans, gonna, shorts | 1 (obbligatorio) |
| Piedi | scarpe, sneakers, stivali | 1 (obbligatorio) |
| Accessori | cintura, borsa, orologio, sciarpa, occhiali | 0–n |

Il **tipo** (t-shirt, maglione…) è una lista predefinita per ogni slot, a cui posso aggiungere voci mie. Scegliere il tipo fissa lo slot.

*Mia scelta:* nessuno slot "pezzo unico" (abito, tuta) nel primo giro. Va aggiunto se servirà.

### Capo

- nome (facoltativo, generato dal tipo + colore se vuoto)
- tipo → slot
- colori: 1–3 colori dominanti, ognuno con hex e famiglia (vedi sotto), ricavati in automatico e correggibili
- formalità: **una o più** tra casual / smart / elegante (es. i jeans scuri sono casual + smart). *Mia scelta:* multipla, perché molti capi stanno bene in più fasce.
- stagione: **una o più** tra caldo / mezza stagione / freddo. Stessa logica della formalità.
- note libere
- foto originale + foto scontornata (PNG o WebP con trasparenza)
- data di inserimento

### Outfit

- capi per slot, rispettando le cardinalità indicate sopra
- nome facoltativo, formalità e stagione dell'occasione per cui è stato creato
- origine: manuale o generato

## Flussi

### Caricamento di un capo

1. Scelgo o scatto una foto (dal telefono si apre la fotocamera).
2. Il server controlla se l'immagine ha già una trasparenza significativa. Se sì, salta lo scontorno; se no, lo esegue.
3. Il server estrae i colori dominanti dai soli pixel opachi.
4. **Anteprima:** vedo il capo scontornato e i colori trovati. Se lo scontorno è sbagliato, posso rifarlo o tenere l'originale.
5. Scelgo tipo, formalità e stagione, correggo i colori se serve e salvo.

L'obiettivo è passare dalla foto al salvataggio in pochi tocchi.

### Caricamento multiplo

1. Seleziono tante foto insieme, dal PC o dalla galleria del telefono.
2. Il server le mette in una coda e le scontorna una alla volta, in background, per restare entro la RAM disponibile. Ogni foto diventa una bozza di capo con lo stato "in elaborazione", poi "da rivedere".
3. Una vista **"Da rivedere"** mi fa scorrere le bozze in fila. Per ognuna vedo lo scontorno e i colori, scelgo tipo, formalità e stagione, poi confermo, rifaccio lo scontorno o scarto la bozza.
4. Posso interrompere e riprendere: le bozze restano lì finché non le confermo o le scarto. Le bozze non compaiono nell'armadio e il generatore le ignora.

*Mia scelta:* nella revisione restano preselezionati formalità e stagione dell'ultima bozza confermata, perché i capi caricati in sequenza tendono a somigliarsi (es. tutte le t-shirt estive).

### Armadio

Una griglia di capi scontornati, filtrabile per slot, colore, formalità e stagione. Toccando un capo si apre il dettaglio, da cui si modifica o si elimina.

### Outfit manuale

Una vista a slot, dall'alto in basso come sul corpo. Per ogni slot scelgo un capo dall'armadio (filtrato su quello slot) e salvo.

### Outfit per un'occasione

1. Scelgo la formalità e la stagione. In aggiunta posso fissare uno o più capi ("parti da questi jeans").
2. L'app filtra i capi compatibili, genera le combinazioni valide per gli slot e le ordina per punteggio cromatico.
3. Mostra le migliori 3–5 proposte, ognuna con i capi impilati per slot. Posso rigenerare (escludendo quelle già viste), sostituire un capo o salvare.

Se un'occasione non ha abbastanza capi negli slot obbligatori, l'app lo dice chiaramente ("nessuna scarpa elegante per il freddo") invece di proporre qualcosa di sbagliato.

## Regole sui colori (generatore)

Ogni colore si lavora in uno spazio percettivo (HSL o meglio OKLCH) e viene classificato come:

- **neutro**: bassa saturazione/croma (nero, bianco, grigi, beige, cammello, marrone desaturato) e, come eccezione esplicita, il blu navy e il denim scuro
- **colore**: tutto il resto, con la sua tinta

Il punteggio di un outfit premia:

- neutri + al massimo un colore d'accento
- tono su tono: stessa tinta con luminosità diverse
- colori analoghi: tinte vicine, circa ±30°
- complementari: tinte opposte, circa 180°, solo in coppia e non su più di due capi

E penalizza:

- più di due tinte accese diverse
- un outfit tutto alla stessa luminosità, senza contrasto (opzionale, peso basso)

I pesi e le soglie precise li decide il builder e vanno tarati sui miei capi veri. Per un capo con più colori conta il colore dominante, con gli altri a peso ridotto.

### Strati facoltativi nel generatore (mia scelta)

- **Capospalla**: obbligatorio per "freddo", proposto se c'è per "mezza stagione", mai per "caldo".
- **Sopra — strato**: proposto per "freddo" e "mezza stagione", mai per "caldo".
- **Elegante**: se ci sono blazer o giacche eleganti, il capospalla viene proposto anche fuori dal freddo.
- **Testa e accessori**: non li aggiunge da solo. Entrano solo se li fisso io o li aggiungo a mano. Concorrono comunque al punteggio cromatico.

I capi di un outfit generato devono avere almeno una formalità e una stagione in comune con l'occasione richiesta.

## Architettura

- **App**: Nuxt (Vue 3), con le route server di Nitro come API. È una PWA installabile.
- **Database**: SQLite su un volume Docker.
- **Immagini**: file su disco, nello stesso volume. Si conservano l'originale e il ritaglio.
- **Scontorno**: servizio Python separato con rembg, esposto via HTTP solo all'app dentro il compose. *Mia scelta, per l'hardware:* il nodo (ThinkCentre M910, i7-7700, senza GPU, HDD a 5400 giri) ha poca RAM libera perché l'LLM del CT 104 ne occupa la maggior parte. Quindi si parte con un modello leggero (isnet-general-use o birefnet-lite) e un limite di memoria sul container. Lo scontorno è un **job asincrono**: il capo appare subito con lo stato "in elaborazione" e l'anteprima arriva quando è pronta. Così l'attesa non blocca il caricamento. Prima di pianificare va misurata la RAM libera reale sul nodo.
- **Estrazione dei colori**: lato server, sui pixel opachi della foto scontornata (es. k-means o quantizzazione).
- **Generatore**: logica pura e testabile (capi + occasione → proposte ordinate), separata da UI e API.
- **Deploy**: `docker compose` su un container o una VM Proxmox. Nessun login.
- **HTTPS**: l'installazione della PWA lo richiede. *Mia scelta:* `tailscale serve`, che dà un certificato valido sul nome `*.ts.net` e funziona uguale in casa e fuori, con Tailscale attivo sul telefono. L'alternativa scartata è traefik + step-ca su `*.home.arpa`, che obbligherebbe a installare la CA sul telefono e funzionerebbe solo in LAN.
- **Backup**: fuori dal primo giro, siamo in sviluppo. Tutto sta in un solo volume, così aggiungerli dopo è facile.

## Lasciato al builder

- Libreria UI (Nuxt UI o altra), ORM o query builder, struttura delle cartelle.
- Formato e risoluzione delle immagini salvate, e le miniature.
- Algoritmo esatto di estrazione dei colori e pesi del punteggio, purché rispettino le regole sopra e siano coperti da test.
- Soglia per considerare "già scontornato" un PNG.
- Modello rembg specifico, se la qualità resta buona su capi appoggiati su letto o pavimento.
