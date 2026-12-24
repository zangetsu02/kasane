# Categorie come nei negozi — design

Approvato il 2026-12-23 ("teniamo tutto … pannello impostazioni", poi "procedi").

## Perché
Le categorie di oggi (Testa, Sopra, Strato, Capospalla, Sotto, Piedi, Accessori) sono zone del corpo pensate per gli outfit, non il modo in cui il proprietario pensa ai suoi vestiti. Vuole le categorie di Zalando e ASOS.

## Cosa
- Categorie visibili divise in **Abbigliamento / Scarpe / Accessori**, ognuna segnata **tutti / uomo / donna**:
  - Abbigliamento: T-shirt e top, Camicie, Polo (uomo), Felpe, Maglioni e cardigan, Gilet, Blazer, Giacche, Cappotti, Pantaloni, Jeans, Shorts, Tute e sport, Gonne (donna), Vestiti (donna), Tute intere (donna)
  - Scarpe: Sneakers, Stivali, Scarpe eleganti (uomo), Mocassini (uomo), Sandali e ciabatte, Scarpe col tacco (donna), Ballerine (donna)
  - Accessori: Cappelli e berretti, Borse e zaini, Cinture, Occhiali, Orologi e gioielli, Sciarpe e guanti
- La zona del corpo resta, nascosta: ogni categoria la porta con sé e gli outfit continuano a usarla. Nell'outfit le zone si leggono: Testa, Giacca o cappotto, Secondo strato, Sopra, Sotto, Vestito o tuta, Scarpe, Accessori.
- **Vestiti e Tute intere** sono una zona nuova, `intero`: vale come Sopra + Sotto insieme e non si combina con loro. Un outfit è completo con (Sopra e Sotto) oppure un intero, più le scarpe.
- **Impostazioni** (icona in alto a destra nell'Armadio): "Categorie da mostrare: Uomo / Donna / Entrambi", salvata sul server (vale su telefono e PC), predefinita Entrambi. Nasconde le categorie dell'altro genere nel modulo del capo e nei filtri; i capi già presenti si vedono sempre e la loro categoria resta selezionata.
- L'Armadio si raggruppa per categoria, nell'ordine dei negozi. Il filtro "Slot" diventa "Categoria". Il dettaglio mostra "Marca · Categoria".
- I capi esistenti passano da soli alle nuove categorie (migrazione). Le categorie create a mano restano, nella sezione che viene dalla loro zona.
- "Nuovo tipo" diventa "Nuova categoria": nome + dove va nell'outfit.
- L'import da link riconosce i nomi nuovi (singolari e sinonimi: "camicia" → Camicie, "vestito" → Vestiti).

## Scelte mie (correggibili)
- Blazer resta categoria a sé: la regola "blazer col caldo per l'elegante" ne ha bisogno. Vale come blazer anche Giacche, come oggi Giacca.
- Piumini e bomber stanno in Giacche; cappotti, trench e parka in Cappotti.
- "Tute e sport" va nella zona Sotto (pantaloni della tuta); le maglie sportive stanno in T-shirt e top.
- Il genere filtra solo cosa si sceglie, non il generatore di outfit.

## Non obiettivi
Costumi e intimo; sottocategorie a tre livelli; foto o icone per categoria.
