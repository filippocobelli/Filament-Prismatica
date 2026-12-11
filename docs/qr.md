# QR · piastrine e portachiavi con QR code

*[English version](en/qr.md)*

QR crea **piastrine stampabili con un QR code**: portachiavi, targhette da tavolo, il Wi‑Fi per gli ospiti, il link di un profilo. Il QR è a due colori, in rilievo o a filo; sotto puoi aggiungere un testo; dentro puoi nascondere un tag NFC.

Versione 0.1. Si apre dalla voce **Crea** → **QR** di FilamentBox (edizioni Lite e Server) o da `qr/index.html`. Interfaccia in italiano e inglese.

## Come funziona

1. **Contenuto**: un link o un testo qualsiasi (anche `tel:…` o `mailto:…`), oppure una rete **Wi‑Fi** (nome, password, protezione, rete nascosta). Inquadrando il QR del Wi‑Fi, iPhone e Android propongono di collegarsi senza digitare la password. La *correzione d'errore* va da L (moduli più grandi) a H (regge graffi e sporco).
2. **Colori**: uno per QR e testo, uno per sfondo e corpo. Se FilamentBox ha bobine puoi sceglierle dall'elenco (i flessibili sono esclusi). Il classico scuro su chiaro è il più sicuro da leggere.
3. **Testo sotto il QR** (facoltativo): scegli testo, carattere e altezza. Non diventa mai più largo del QR.
4. **Forma**:
   - **Piastrina** quadrata con angoli arrotondati, oppure **Portachiavi** con l'occhiello e il foro per l'anello.
   - **In rilievo**: il QR sta sopra lo sfondo. Un solo cambio di colore, quindi va bene anche senza AMS (pausa e cambio a mano).
   - **A filo**: QR e sfondo sullo stesso piano, stampato a faccia in giù sul piatto: la faccia viene liscia come il piatto (ottima con il piatto texturizzato). I due colori sono negli stessi strati, quindi serve l'AMS.
5. **Supporto da tavolo** (facoltativo): **Cubo** con la faccia dritta, **Cuneo 45°** o **Cuneo 30°** (più basso, si legge guardando dall'alto). Il supporto è un pezzo a parte nel colore dello sfondo: la piastrina si appoggia sulla faccia, si ferma contro il dentino in basso e si fissa con un biadesivo o una goccia di colla. In questo modo il QR si stampa sempre in piano, nitido e a due colori.
6. **Dimensioni**: lato del QR, margine bianco attorno (in moduli), bordo, raggio degli angoli, spessore, rilievo (o spessore del colore, se a filo).
7. **NFC**: spunta *tasca per un tag NFC* e scegli diametro (25,6 mm per i tag da 25 mm) e profondità (0,4–0,6 mm per gli adesivi NTAG, 1–1,2 mm per i gettoni in PVC). La tasca è chiusa dentro la piastrina: la stampa **si ferma** quando la tasca è finita, metti il tag e riprendi; gli strati sopra lo coprono. Se serve, lo spessore aumenta da solo.
8. **Stampa**: scegli la stampante (X1 Carbon, P1S, P1P, A1, A1 mini) e il cambio colore (**AMS** o **a mano** con pausa). Scarichi un 3MF, oppure uno ZIP con il 3MF della piastrina e quello del supporto. C'è anche il PNG del QR.

## Controlli

- **Si legge / non si legge**: l'anteprima viene letta da un lettore QR vero (ZXing), con i colori scelti.
- **Moduli**: sotto 0,8 mm non si stampano bene con un ugello da 0,4; sopra 1,2 mm vengono nitidi. Se sono piccoli: lato più grande, contenuto più corto o correzione d'errore più bassa.
- **Contrasto** fra i due colori, **tag NFC** che non ci sta, pezzo **più grande del piatto**.
- Il riepilogo mostra filamenti, grammi stimati e cosa succede durante la stampa (cambio colore e pausa per il tag, con le quote).

## Consigli

- Per i portachiavi 30–40 mm di lato vanno bene per link corti; per il Wi‑Fi meglio 40–50 mm.
- Usa link corti: meno caratteri, moduli più grandi.
- In Bambu Studio/Orca la pausa e il cambio colore si vedono sul cursore degli strati: controlla le quote prima di stampare.
- Il tag va messo con il lato dell'antenna verso la faccia del QR; si legge appoggiando il telefono sulla piastrina.

## Librerie

qrcode-generator 1.4.4 di Kazuhiko Arase (MIT) per il QR; ZXing per la verifica di lettura; Clipper, libtess e fflate come Tratto e Strati. Caratteri come Strati.
