# Backup e migrazione tra edizioni

**Impostazioni → Backup dei dati** funziona uguale nelle due edizioni.

- **Esporta backup** scarica `filamentbox-backup-AAAA-MM-GG.json` con bobine, posizioni, consumi e fatture importate.
- **Ripristina** carica un file di backup e **sostituisce** i dati attuali (prima chiede conferma).

Il backup **non** contiene token, chiavi API né configurazioni di Home Assistant.

## Passare da un'edizione all'altra

| Da → a | Come |
|---|---|
| Lite → Server | Esporta dalla Lite, installa il server, ripristina dal server |
| Server → Lite | Esporta dal server, apri la Lite, ripristina |
| Lite su un altro PC o telefono | Esporta, copia il file, ripristina sull'altro dispositivo |

Dopo un passaggio da Lite a server, associa le bobine agli slot da Stampante: nella Lite gli slot erano assegnati a mano.

## Backup del server

Nell'edizione Server puoi anche copiare i file della cartella del server: `db.json` (dati e token del webhook), `ha_config.json` e `claude_config.json`. Questi contengono segreti: tienili fuori da git e da cartelle condivise.
