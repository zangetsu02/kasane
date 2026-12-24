# Generatore di outfit: stile e colori — design

> **Modifica del 2026-12-23:** il proprietario ha tolto il meteo ("no no mettere il meteo"). Niente città, niente Open-Meteo, niente scelta del giorno: la stagione resta una scelta (Caldo, Mezza, Freddo), preselezionata dal mese corrente. Le parti sul meteo qui sotto non valgono più.

Approvato il 2026-12-23 ("va bene così").

## Perché
Oggi "Cosa mi metto" chiede formalità e stagione e giudica solo i colori, con poche regole. Il proprietario vuole:
- scegliere per **oggi o per un giorno preciso**, con il meteo di quel giorno;
- ragionare per **stile** (il suo armadio è soprattutto streetwear) invece che per formalità;
- abbinamenti di colore più ricchi, ispirati alla teoria dei colori della guida [Italmoda Pisani](https://www.italmodapisani.com/abbinamento-colori/);
- una schermata più comoda.

## Obiettivi
1. **Stile al posto della Formalità**, sui capi e sulla generazione: Streetwear, Casual, Sport, Minimal, Elegante. Un capo può averne più di uno.
2. **Stile di partenza dalla categoria**: un capo nuovo arriva in "Da rivedere" con gli stili già messi in base alla categoria, e il proprietario corregge le eccezioni.
3. **Stili vicini**:
   - Streetwear va con Casual e Sport.
   - Casual va con Streetwear, Sport e Minimal.
   - Minimal va con Casual ed Elegante.
   - Sport ed Elegante non stanno mai nello stesso outfit.

   Il generatore preferisce i capi dello stile scelto e usa i vicini solo per completare.
4. **"Quando"**: Oggi (preselezionato), Domani, i prossimi giorni come scorciatoie, oppure una data qualsiasi.
   - Entro i 16 giorni coperti dalla previsione: meteo vero da Open-Meteo (gratuito, senza chiave), per la città scritta nelle Impostazioni.
   - Altrimenti, o se il servizio non risponde: la stagione si deduce dal mese.
   - La temperatura percepita media del giorno decide la stagione già usata dai capi: ≥ 22° caldo, 12–22° mezza, < 12° freddo. Il proprietario può forzarla con un tocco.
5. **Colori**: alle regole di oggi (neutri + un accento, tono su tono, analoghi, complementari) si aggiungono:
   - complementari divergenti e triade, con i colori alla stessa intensità (tutti accesi o tutti spenti);
   - il colore forte sui capi piccoli (scarpe, cappello, accessori), non su felpa e pantaloni insieme a un altro accento;
   - scuro + un accento deciso: premiato;
   - accessorio fissato più saturo del resto: premiato;
   - rosso e verde accesi nello stesso outfit: mai;
   - stagione: d'estate preferenza per chiari e caldi, d'inverno per scuri e spenti (solo preferenza);
   - neutri in più: denim, crema, verde oliva.

   Ogni proposta dice la regola in parole ("Complementari divergenti: blu, arancio e giallo", "Scuro con accento rosso").
6. **Schermata**: Quando, meteo, Stile, "Fissa un capo", proposte a scorrimento. Toccando un capo di una proposta ci sono due azioni:
   - **Tienilo**: diventa fissato e il resto si rigenera.
   - **Cambia solo questo**: lo stesso outfit con un altro capo al suo posto.

## Non obiettivi
- "L'ho indossato" e le statistiche d'uso.
- Le fantasie.
- La palette personale (incarnato).
- Il quartetto di colori.
- La pioggia (solo temperatura).

## Vincoli
- La città è l'unico dato che esce verso un servizio esterno (Open-Meteo, geocoding e previsione). Niente posizione GPS.
- Le chiamate al meteo le fa il server (il telefono parla solo con l'app) e hanno una cache, così più proposte per lo stesso giorno non richiamano il servizio.
- Gli outfit salvati restano validi. Il loro campo "formalità" diventa "stile" con la stessa conversione dei capi.

## Conversione dei dati esistenti
- Formalità sui capi: casual → Casual, smart → Minimal, elegante → Elegante. In più, i capi delle categorie che suggeriscono Streetwear (Felpe, T-shirt e top, Sneakers, Cappelli e berretti, Tute e sport) ricevono anche Streetwear.
- Gli outfit salvati con formalità: casual → Casual, smart → Minimal, elegante → Elegante.

## Scelte mie, correggibili
- Gli stili di partenza per categoria (tabella nel piano).
- La temperatura usata è la media fra la massima e la minima percepite.
- La stagione dal mese, per l'Italia: giugno–settembre caldo, dicembre–febbraio freddo, il resto mezza.
- Scorciatoie di data: Oggi, Domani e i 5 giorni successivi col nome del giorno, più "altra data".
- "Cambia solo questo" tiene fissi tutti gli altri capi dell'outfit e chiede al generatore un capo diverso per quella posizione.
- Il peso visivo di un capo dipende dalla sua posizione (giacca e vestito pesano di più, scarpe e cappello poco, accessori pochissimo). Serve per la regola "colore forte sui capi piccoli".

- **Vicini come preferenza, non come filtro**: i capi dello stile scelto e quelli degli stili vicini sono sempre candidati. Un capo che ha lo stile scelto vale di più nel voto, così un vicino vince solo se i colori sono molto migliori. Un capo senza lo stile scelto né un vicino non entra.
- **Stili multipli e "Sport con Elegante mai"**: due capi stanno insieme se almeno uno stile dell'uno è uguale o vicino a uno stile dell'altro. Sneakers Streetwear+Sport e un blazer Casual+Elegante vanno bene (Streetwear è vicino a Casual); una tuta solo Sport e un blazer solo Elegante no.
- **Denim neutro per categoria**: i capi della categoria Jeans contano come neutri qualunque sia il loro blu. Una camicia blu resta un colore. Crema e verde oliva sono neutri per colore.
- **Uno stile alla volta, obbligatorio**: si sceglie sempre uno stile; l'app ricorda l'ultimo usato (al primo avvio Streetwear). Gli outfit salvati tengono quello stile.
- Un capo fissato si usa anche se il suo stile non è quello scelto né un vicino.

## Lasciato al costruttore
Le soglie numeriche dei colori (cosa è "acceso", la tolleranza sulla ruota), purché i casi dell'elenco sopra si comportino come scritto. Il disegno preciso delle schermate, dentro il sistema di design esistente (DESIGN.md).
