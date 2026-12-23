# Bambu tag for Flipper Zero

From a spool's details, **🐬 Bambu tag for Flipper Zero** prepares an RFID tag that the AMS recognises as Bambu filament. The spool then shows in the Bambu app (colour and material in the slot) without LAN mode.

## How it works

Bambu tags are signed: you cannot create them with your own data. You can only **copy an original tag**, including its UID, onto a "magic" tag that lets you rewrite it. FilamentBox:

1. suggests the **Bambu material** closest to the spool's (PLA+ → PLA Tough, PETG → PETG HF, Silk → PLA Silk…), which you can change;
2. lists the **Bambu colours closest** to the spool's colour first;
3. shows the temperatures, bed and weight written in the tag: the AMS will use those and the Bambu profile, not your spool's data;
4. picks a **UID not already used** by another spool (two identical tags in the AMS would get mixed up) and remembers it on the spool;
5. downloads the **.nfc** file for the Flipper Zero.

The copies come from the public [Bambu-Lab-RFID-Library](https://github.com/queengooborg/Bambu-Lab-RFID-Library) (GPL-3.0), downloaded from GitHub when used, at a pinned version. FilamentBox does not contain it. An internet connection is needed.

## Writing the tag with the Flipper

1. Use **Gen 4 FUID** or **Gen 4 “Ultimate”** tags (MIFARE Classic 1K, 4-byte UID, 13.56 MHz). According to the [Bambu Research Group guide](https://github.com/queengooborg/Bambu-Lab-RFID-Tag-Guide/blob/main/docs/WriteTags.md), **Gen 2 CUID** tags no longer work reliably with the AMS (it can ruin them), **Gen 1** tags are rejected and the Flipper cannot seal **UFUID** tags.
2. Copy the file to the `nfc` folder on the Flipper's SD card (qFlipper or the Flipper phone app).
3. On the Flipper: **Apps → NFC → NFC Magic → Check Magic Tag** with the blank tag on the back, then **More → Write** and pick the file. A FUID locks after the first write.
4. Check with **NFC → Read**: the UID must match the one FilamentBox shows. Then stick the tag on the spool and load it in the AMS.

**To be tried with a real tag**: writing from the Flipper onto FUID is not yet verified.

## Limits

- The colour must be one of the Bambu colours in the collection; material and temperatures are those of the copied tag.
- It works until Bambu changes the AMS firmware.
- FilamentBox's PN532 reader already reads Bambu tags; writing them directly with the PN532 is still to be evaluated.
