# Deploy su Vercel

## 1. Collega un PostgreSQL raggiungibile da Vercel

Il `DATABASE_URL` presente in un ambiente locale punta a `127.0.0.1`: su Vercel quell'indirizzo non è raggiungibile. Crea/collega un database PostgreSQL ospitato dal Marketplace Vercel (per esempio Neon) oppure usa un provider PostgreSQL esterno.

### Opzione A — Neon dal Marketplace Vercel (consigliata)

1. Apri il progetto su [vercel.com](https://vercel.com) → **Storage** → **Create** → **Neon Postgres** (oppure **Marketplace** → cerca "Neon" → **Add**).
2. Scegli un nome per il database (es. `galleria`) e la regione più vicina ai tuoi utenti (per l'Italia, `eu-central-1` Francoforte è una buona scelta; se disponibile, Milano).
3. Conferma la creazione. L'integrazione Neon aggiunge automaticamente al progetto le variabili:
   - `POSTGRES_URL` — URL **pooled** (PgBouncer), usata dall'applicazione;
   - `POSTGRES_URL_UNPOOLED` — URL **diretta**, usata da Drizzle per lo schema;
   - più altre variabili (`POSTGRES_HOST`, `PGUSER`, …) che l'app non usa.
4. In **Settings → Environment Variables** verifica che le variabili siano attive per **Production, Preview e Development**. Il codice accetta già `POSTGRES_URL`, quindi **non serve duplicarla** come `DATABASE_URL`. Se preferisci i nomi `DATABASE_URL` / `DATABASE_URL_UNPOOLED`, aggiungili a mano copiando i valori corrispondenti.

### Opzione B — Provider PostgreSQL esterno

Nel progetto Vercel apri **Settings → Environment Variables** e configura:

- `DATABASE_URL`: URL PostgreSQL **pooled** da usare dall'applicazione. Se il provider espone `POSTGRES_URL` invece di `DATABASE_URL`, il codice accetta anche quello.
- `DATABASE_URL_UNPOOLED` (facoltativa): URL diretta per applicare lo schema con Drizzle quando il provider distingue l'URL pooled da quella diretta.

Seleziona gli ambienti necessari (Production, Preview e/o Development). Non usare `localhost` e non inserire le URL nel codice o nei file committati.

> **Pooled vs diretta:** le Vercel Functions sono serverless e aprono molte connessioni brevi: per l'app usa sempre l'URL pooled. Per `drizzle-kit push` usa invece l'URL diretta (unpooled), perché le migrazioni non devono passare da PgBouncer. `drizzle.config.ts` preferisce già `DATABASE_URL_UNPOOLED` / `POSTGRES_URL_UNPOOLED` per lo schema.

## 2. Applica lo schema una volta

Da un terminale con il progetto Vercel collegato, scarica le variabili in un file locale ignorato da Git e crea le tabelle:

```bash
npx vercel link
npx vercel env pull .env.local
npm run db:push
```

(`npm run db:push` è un alias di `npx drizzle-kit push`.)

Il file `drizzle.config.ts` preferisce `DATABASE_URL_UNPOOLED` per le modifiche allo schema, se disponibile; l'app usa invece `DATABASE_URL` o `POSTGRES_URL`.

Se `drizzle-kit` chiede conferma per modifiche con perdita di dati, rispondi `y` (al primo push su un database vuoto non ci sono dati da perdere). Il file `.env.local` è in `.gitignore`: non committarlo mai.

## 3. Ridistribuisci

Le variabili Vercel non vengono aggiunte alle distribuzioni già create. Dopo averle salvate, fai un nuovo deploy (o un redeploy) e apri `/api/health`: con il database raggiungibile deve rispondere con `{ "ok": true }`.

- **Redeploy manuale:** Vercel → **Deployments** → `⋯` sull'ultimo deploy → **Redeploy**.
- **Deploy automatico:** un push su `main` (se il progetto è collegato a GitHub) crea una nuova distribuzione con le variabili aggiornate.

## Risoluzione dei problemi

- **`/api/health` → `503`**: la variabile `DATABASE_URL`/`POSTGRES_URL` manca (o punta a `localhost`). Controlla **Settings → Environment Variables** e fai un redeploy.
- **`/api/health` → `500`**: il database è configurato ma non risponde, oppure lo schema non è stato applicato. Esegui di nuovo `npm run db:push` con l'URL diretta.
- **`drizzle-kit` dice "Imposta DATABASE_URL…"**: `.env.local` non è stato scaricato o è vuoto. Ripeti `npx vercel env pull .env.local`.
- **Errore di connessione durante il push**: stai usando l'URL pooled per lo schema. Usa `DATABASE_URL_UNPOOLED` (diretta) per `db:push`.

## Note

- Le immagini caricate tramite la route dell'app sono limitate a 3 MB ciascuna e inviate una per richiesta per restare sotto il limite standard delle Vercel Functions.
- La build non richiede una connessione al database; se la variabile manca, la home mostra l'avviso di configurazione e le API restituiscono `503` con un messaggio esplicito.
- Il file `.npmrc` autorizza il postinstall di `esbuild` segnalato da npm, mantenendo la policy limitata a quel pacchetto.
- L'avviso `Unknown env config "cache-dir"` è una configurazione npm dell'ambiente di build e non interrompe da solo la compilazione. Per individuare un errore serve la parte finale completa dei log, in particolare la prima riga `Error` / `Failed to compile`.
