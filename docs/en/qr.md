# QR · tiles and keychains with a QR code

*[Versione italiana](../qr.md)*

QR makes **printable tiles with a QR code**: keychains, desk signs, guest Wi‑Fi, a profile link. The QR is two‑colour, raised or flush; you can add a text under it and hide an NFC tag inside.

Version 0.1. Open it from **Create** (Crea) → **QR** in FilamentBox (Lite and Server editions) or from `qr/index.html`. Interface in Italian and English.

## How it works

1. **Content**: a link or any text (also `tel:…` or `mailto:…`), or a **Wi‑Fi** network (name, password, security, hidden). When scanned, iPhone and Android offer to join without typing the password. *Error correction* goes from L (bigger modules) to H (survives scratches and dirt).
2. **Colours**: one for QR and text, one for background and body. If FilamentBox has spools you can pick them from the list (flexibles are excluded). Dark on light is the safest to read.
3. **Text under the QR** (optional): text, typeface and height. It is never wider than the QR.
4. **Shape**:
   - Square **Tile** with rounded corners, or **Keychain** with an eyelet and a hole for the ring.
   - **Raised**: the QR sits on top of the background. One colour change only, so it also works without an AMS (pause and swap by hand).
   - **Flush**: QR and background on the same plane, printed face down on the bed: the face is as smooth as the plate (great on a textured plate). Both colours are in the same layers, so it needs an AMS.
5. **Desk stand** (optional): **Cube** with an upright face, **Wedge 45°** or **Wedge 30°** (lower, read from above). The stand is a separate piece in the background colour: the tile rests on the face, stops against the lip and is fixed with double‑sided tape or a drop of glue. This way the QR is always printed flat, sharp and in two colours.
6. **Size**: QR side, quiet zone (in modules), border, corner radius, thickness, relief (or colour depth when flush).
7. **NFC**: tick *pocket for an NFC tag* and choose diameter (25.6 mm for 25 mm tags) and depth (0.4–0.6 mm for NTAG stickers, 1–1.2 mm for PVC coins). The pocket is sealed inside the tile: the print **pauses** when the pocket is done, drop the tag in and resume; the layers above cover it. Thickness grows by itself if needed.
8. **Print**: choose the printer (X1 Carbon, P1S, P1P, A1, A1 mini) and the colour change (**AMS** or **by hand** with a pause). You get one 3MF, or a ZIP with the tile and stand 3MFs. A PNG of the QR is also available.

## Checks

- **Scans / does not scan**: the preview is read by a real QR reader (ZXing) with the chosen colours.
- **Modules**: below 0.8 mm they do not print well with a 0.4 nozzle; above 1.2 mm they come out sharp. If too small: bigger side, shorter content or lower error correction.
- **Contrast** between the two colours, **NFC tag** that does not fit, part **larger than the bed**.
- The summary lists filaments, estimated grams and what happens during the print (colour change and tag pause, with heights).

## Libraries

qrcode-generator 1.4.4 by Kazuhiko Arase (MIT) for the QR; ZXing for the scan check; Clipper, libtess and fflate like Tratto and Strati. Typefaces like Strati.
