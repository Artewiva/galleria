# Deploy su Vercel

> **Guida breve e passo-passo:** `GUIDA_VERCEL_SEMPLICE.md`. Questo file è il riferimento tecnico completo (pooled vs diretta, `db:push`, troubleshooting dei log).

Due cose sono indipendenti e vanno fatte entrambe:

1. **Variabili d'ambiente** sul progetto Vercel (`DATABASE_URL` verso un PostgreSQL ospitato, non `localhost`).
2. **Schema presente** sul database: le tabelle `galleries` e `photos` vengono create automaticamente al primo accesso, ma se l'utente non ha i permessi di scrittura le pagine rispondono `500` anche con la build verde.

La `build` invece **non richiede il database**: se la variabile manca, la home mostra l'avviso di configurazione e le API rispondono `503` con un messaggio esplicito. Se la build fallisce, quindi, la causa non è quasi mai l'assenza di `DATABASE_URL`.

## 1. Collega un PostgreSQL raggiungibile da Vercel

Il `DATABASE_URL` presente in un ambiente locale punta a `127.0.0.1`: su Vercel quell'indirizzo non è raggiungibile. Il codice (`src/db/index.ts`) scarta automaticamente un URL locale quando gira su Vercel (`VERCEL=1`), quindi una variabile sbagliata non rompe la build ma lascia l'app nello stato "database non configurato".

### Opzione A — Neon dal Marketplace Vercel (consigliata)

1. Apri il progetto su [vercel.com](https://vercel.com) → **Storage** → **Create** → **Neon Postgres** (oppure **Marketplace** → cerca "Neon" → **Add**).
2. Scegli un nome per il database (es. `galleria`) e la regione più vicina ai tuoi utenti (per l'Italia `eu-central-1` Francoforte è una buona scelta; se disponibile, Milano).
3. Conferma. L'integrazione aggiunge automaticamente al progetto:
   - `POSTGRES_URL` — URL **pooled** (PgBouncer), usata dall'applicazione;
   - `POSTGRES_URL_UNPOOLED` — URL **diretta**, usata da Drizzle per lo schema;
   - altre variabili (`POSTGRES_HOST`, `PGUSER`, …) che l'app non usa.
4. In **Settings → Environment Variables** verifica che siano attive per **Production, Preview e Development**. Il codice accetta già `POSTGRES_URL`: **non serve duplicarla** come `DATABASE_URL`. Se preferisci i nomi `DATABASE_URL` / `DATABASE_URL_UNPOOLED`, aggiungili a mano copiando i valori corrispondenti.

### Opzione B — Supabase

1. Crea il progetto su [supabase.com](https://supabase.com) e apri **Project Settings → Database → Connection string**.
2. Copia la stringa **Connection pooling** (porta `6543`, per l'app) e la **Direct connection** (porta `5432`, per lo schema). La password è quella scelta alla creazione del progetto.
3. Nel progetto Vercel: **Settings → Environment Variables**, aggiungi
   - `DATABASE_URL` = stringa pooled (`...pooler.supabase.com:6543/postgres?sslmode=require`)
   - `DATABASE_URL_UNPOOLED` = stringa diretta (`...supabase.co:5432/postgres?sslmode=require`)

   spuntando **Production**, **Preview** e **Development**, poi **Save**.
4. Applica lo schema (punto 2 qui sotto): su Supabase puoi anche incollare `drizzle/0000_init.sql` in **SQL Editor** → **Run**.

> **Password con caratteri speciali:** se contiene `@ : / ? # %`, va percent-encoded nell'URL (es. `p@ss` → `p%40ss`). Un URL malformato dà `500` su `/api/health`, non un errore di build.

### Opzione C — Altro provider PostgreSQL

Nel progetto Vercel apri **Settings → Environment Variables** e configura:

- `DATABASE_URL`: URL PostgreSQL **pooled** usata dall'applicazione. Se il provider espone solo `POSTGRES_URL`, il codice accetta anche quello.
- `DATABASE_URL_UNPOOLED` (facoltativa): URL diretta per applicare lo schema con Drizzle, quando il provider distingue le due URL.

Non usare `localhost` e non inserire URL nel codice o in file committati.

> **Pooled vs diretta:** le Vercel Functions sono serverless e aprono molte connessioni brevi: per l'app usa sempre l'URL pooled. Per `drizzle-kit push` usa invece l'URL diretta, perché le migrazioni non devono passare da PgBouncer. `drizzle.config.ts` preferisce già `DATABASE_URL_UNPOOLED` / `POSTGRES_URL_UNPOOLED`.

## 2. Applica lo schema (di norma automatico)

**Non serve fare nulla:** al primo accesso l'app crea le tabelle mancanti con `ensureSchema()` (`src/db/index.ts`), in modo idempotente. Se l'utente del database non ha i permessi di `CREATE TABLE`, `/api/health` risponde `500` con l'indicazione di usare una delle strade qui sotto. Disattivabile con `GALLERIA_AUTO_SCHEMA=0` se preferisci gestire lo schema solo con Drizzle.

Tre strade equivalenti per applicarlo manualmente:

- **SQL a mano (nessun tooling):** incolla il contenuto di `drizzle/0000_init.sql` nell'SQL editor del provider (Supabase, Neon, ecc.).
- **Da terminale con le variabili Vercel:**

```bash
npx vercel link
npx vercel env pull .env.local
npm run db:push
```

- **Con un URL esplicito:** `DATABASE_URL_UNPOOLED="postgresql://..." npm run db:push`.

(`npm run db:push` è un alias di `npx drizzle-kit push`.)

Se `drizzle-kit` chiede conferma per modifiche con perdita di dati, rispondi `y` (al primo push su un database vuoto non ci sono dati da perdere). Il file `.env.local` è in `.gitignore`: non committarlo mai.

## 3. Ridistribuisci

Le variabili Vercel non vengono aggiunte alle distribuzioni già create. Dopo averle salvate serve un nuovo deploy (o un redeploy) e poi la verifica su `/api/health`.

- **Redeploy manuale:** Vercel → **Deployments** → `⋯` sull'ultimo deploy → **Redeploy**. Per bypassare la cache di build, nel dialogo di conferma apri le opzioni avanzate e disattiva **Build cache** (o usa *Redeploy without cache*, se presente).
- **Deploy automatico:** un push sul branch collegato crea una nuova distribuzione con le variabili aggiornate.

Esiti attesi di `GET /api/health`:

| Risposta | Significato | Cosa fare |
| --- | --- | --- |
| `200 { "ok": true }` | Database raggiungibile e schema presente | Niente: l'app è pronta |
| `503` con "Database non configurato" | `DATABASE_URL`/`POSTGRES_URL` assente o puntata a `localhost` | Imposta la variabile e ridistribuisci |
| `500` con "Connessione al database non riuscita" | URL sbagliata, password/encoding errati, SSL non consentito, host non raggiungibile | Ricopia la stringa dal provider, controlla `?sslmode=require` |
| `500` con "schema assente" | Database ok ma tabelle mancanti | Esegui il punto 2 |

Ogni risposta di `/api/health` include un blocco `deployment` con `environment` (`production`/`preview`/`development`/`locale`), `commit`, `branch` e la **presenza** delle variabili `DATABASE_URL`, `POSTGRES_URL`, `DATABASE_URL_UNPOOLED`, `POSTGRES_URL_UNPOOLED` (solo `true`/`false`, mai i valori). Serve a distinguere "variabile mai salvata", "salvata ma su un altro ambiente" e "deploy precedente al salvataggio". Le stesse informazioni compaiono nell'avviso in home quando il database non è configurato.

## Risoluzione dei problemi

### La build si ferma su `Collecting page data` (es. `/api/galleries/[id]/photos`)

Questo passaggio **non esegue query**: Next.js carica i moduli delle route per raccoglierne la configurazione. Un errore qui è quasi sempre un problema di *codice o dipendenze*, non di database:

- tutte le route che usano il database hanno `export const dynamic = "force-dynamic"`, quindi non vengono prerenderizzate;
- `src/db/index.ts` crea il pool solo alla prima query (proxy), quindi nessuna connessione parte durante la build;
- `pg` è dichiarato in `serverExternalPackages` (`next.config.ts`) per non essere impacchettato nel bundle server.

Per capire la causa serve **la parte finale completa del log**, non solo l'ultima riga: cerca la prima riga `Error:`, `Failed to compile` o `Module not found`.

- `Module not found` / `Missing …` → dipendenza mancante o `package-lock.json` non allineato (`npm ci` in locale deve passare).
- `Dynamic server usage` → una route usa `cookies()`/`headers()`/`fetch` senza `force-dynamic`.
- `Unknown env config "cache-dir"` **non** è la causa: è un avviso di configurazione npm dell'ambiente di build.

Se il deploy fallito è vecchio, verifica che Vercel stia buildando il commit più recente (`Deployments` → il deploy in cima deve corrispondere all'ultimo commit del branch) e rilancia con **Redeploy**.

### Warning che compaiono nel log ma NON sono errori

Un log di build Vercel inizia spesso con queste righe. Sono tutte **avvisi** e non fermano la build; l'errore vero, se c'è, sta più in basso (`Error:`, `Failed to compile`).

| Riga del log | Cosa significa | Cosa fare |
| --- | --- | --- |
| `npm warn Unknown env config "cache-dir"` | Vercel passa a npm un'opzione che npm 12 non riconosce più | Niente |
| `npm warn install-scripts … esbuild@… (postinstall: node install.js)` | npm 12 blocca per default gli script di install non approvati | Niente: è già autorizzato in `package.json` → `allowScripts`; `esbuild` funziona anche senza (usa i binari delle optional dependencies) |
| `[DEP0205] DeprecationWarning: module.register()` | API ESM deprecata, usata internamente dai tool | Niente |
| `npm warn deprecated @esbuild-kit/…`, `eslint@…` | Pacchetti dev non più mantenuti, usati solo da `drizzle-kit` | Niente |

Verificato in locale con npm 12.2.3: `npm ci` + `next build` a posto sia con gli script bloccati sia con `allowScripts` approvato; e con gli script bloccati `esbuild --version` e un bundle funzionano comunque.

### Altri errori

- **`drizzle-kit` dice "Imposta DATABASE_URL…"**: `.env.local` non è stato scaricato o è vuoto. Ripeti `npx vercel env pull .env.local`.
- **Errore di connessione durante il push**: stai usando l'URL pooled per lo schema. Usa `DATABASE_URL_UNPOOLED` (diretta) per `db:push`.
- **Caricamento foto rifiutato**: ogni immagine è limitata a 3 MB e inviata una per richiesta, per restare sotto il limite del body delle Vercel Functions.

## Note

- Le immagini caricate tramite la route dell'app sono limitate a 3 MB ciascuna e inviate una per richiesta.
- La build non richiede una connessione al database; se la variabile manca, la home mostra l'avviso di configurazione e le API restituiscono `503`.
- `drizzle/` contiene la migrazione SQL generata dallo schema (`drizzle/0000_init.sql`): è la sorgente di verità da incollare nel provider o da applicare con Drizzle.
- Gli script di install di `esbuild` sono autorizzati in `package.json` (`allowScripts`): l'ambiente Vercel usa npm 12, che di default li blocca con un warning. Sono dipendenze di `drizzle-kit`/`tsx`, non della build Next, quindi anche bloccati non cambierebbero nulla.
