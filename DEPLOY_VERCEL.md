# Deploy su Vercel

## 1. Collega un PostgreSQL raggiungibile da Vercel

Il `DATABASE_URL` presente in un ambiente locale punta a `127.0.0.1`: su Vercel quell'indirizzo non è raggiungibile. Crea/collega un database PostgreSQL ospitato dal Marketplace Vercel (per esempio Neon) oppure usa un provider PostgreSQL esterno.

Nel progetto Vercel apri **Settings → Environment Variables** e configura:

- `DATABASE_URL`: URL PostgreSQL **pooled** da usare dall'applicazione. Se il provider espone `POSTGRES_URL` invece di `DATABASE_URL`, il codice accetta anche quello.
- `DATABASE_URL_UNPOOLED` (facoltativa): URL diretta per applicare lo schema con Drizzle quando il provider distingue l'URL pooled da quella diretta.

Seleziona gli ambienti necessari (Production, Preview e/o Development). Non usare `localhost` e non inserire le URL nel codice o nei file committati.

## 2. Applica lo schema una volta

Da un terminale con il progetto Vercel collegato, scarica le variabili in un file locale ignorato da Git e crea le tabelle:

```bash
npx vercel link
npx vercel env pull .env.local
npx drizzle-kit push
```

Il file `drizzle.config.ts` preferisce `DATABASE_URL_UNPOOLED` per le modifiche allo schema, se disponibile; l'app usa invece `DATABASE_URL` o `POSTGRES_URL`.

## 3. Ridistribuisci

Le variabili Vercel non vengono aggiunte alle distribuzioni già create. Dopo averle salvate, fai un nuovo deploy (o un redeploy) e apri `/api/health`: con il database raggiungibile deve rispondere con `{ "ok": true }`.

## Note

- Le immagini caricate tramite la route dell'app sono limitate a 3 MB ciascuna e inviate una per richiesta per restare sotto il limite standard delle Vercel Functions.
- La build non richiede una connessione al database; se la variabile manca, la home mostra l'avviso di configurazione e le API restituiscono `503` con un messaggio esplicito.
- Il file `.npmrc` autorizza il postinstall di `esbuild` segnalato da npm, mantenendo la policy limitata a quel pacchetto.
- L'avviso `Unknown env config "cache-dir"` è una configurazione npm dell'ambiente di build e non interrompe da solo la compilazione. Per individuare un errore serve la parte finale completa dei log, in particolare la prima riga `Error` / `Failed to compile`.
