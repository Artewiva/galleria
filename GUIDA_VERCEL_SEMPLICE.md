# Collegare il database su Vercel — guida semplice

Ti servono **3 passaggi** e circa 5 minuti. Non devi scrivere SQL né creare tabelle a mano: le crea l'app al primo accesso.

Prima di iniziare, sappi che:

- La **build non dipende dal database**: se il deploy è verde, il collegamento è un passaggio separato.
- Dopo aver cambiato una variabile su Vercel serve **sempre** un nuovo deploy: le variabili non arrivano ai deploy già fatti.

---

## Scelta rapida: hai già un database?

| Situazione | Vai a |
| --- | --- |
| **No, non ho nessun database** | [Percorso A](#percorso-a--non-ho-ancora-un-database-3-click-senza-copia-incolla) |
| **Sì, ho già Supabase (o Neon, o un altro PostgreSQL)** | [Percorso B](#percorso-b--ho-già-un-database-solo-da-incollare-la-stringa) |

---

## Percorso A — non ho ancora un database (3 click, senza copia-incolla)

Qui Vercel crea il database e collega le variabili da solo: **non devi copiare nessuna password**.

1. Apri <https://vercel.com/dashboard> e clicca sul progetto (si chiama `galleria`).
2. Nel menu in alto del progetto clicca **Storage** (se non lo vedi: **Marketplace**).
3. Clicca **Create** / **Create Database** → scegli **Neon** → **Continue**.
   - Nome: `galleria` (va bene qualsiasi).
   - Region: **Frankfurt** (`eu-central-1`) o la più vicina all'Italia.
   - Clicca **Create** / **Add Integration**.
   - Se chiede di scegliere il progetto, seleziona `galleria` e conferma con **Connect**.
4. Vai su **Deployments** → sull'ultimo deploy clicca i **tre puntini `⋯`** → **Redeploy** → conferma.

Fatto: passa alla [verifica](#verifica-finale). Le variabili `POSTGRES_URL` / `POSTGRES_URL_UNPOOLED` vengono aggiunte automaticamente e il codice le legge già — **non devi creare `DATABASE_URL`**.

---

## Percorso B — ho già un database (solo da incollare la stringa)

### B1. Copia la stringa di connessione

**Se usi Supabase:**

1. Apri il progetto su <https://supabase.com/dashboard> → ingranaggio **Project Settings** (in basso a sinistra).
2. Clicca **Database** → scorri fino a **Connection string** → scheda **URI**.
3. Copia la stringa che contiene `pooler.supabase.com:6543` (è quella "pooled"). La password è quella scelta quando hai creato il progetto; se l'hai persa, usa **Reset database password**.
4. Se hai voglia di un secondo passaggio, copia anche la stringa **Direct connection** (`...supabase.co:5432`): serve solo per modifiche future allo schema.

**Se usi Neon:** <https://console.neon.tech> → progetto → **Connect** → copia la stringa **Pooled connection** (contiene `-pooler`).

La stringa deve somigliare a questa (con `?sslmode=require` in fondo):

```
postgresql://utente:password@host:6543/postgres?sslmode=require
```

### B2. Incollala su Vercel

1. <https://vercel.com/dashboard> → progetto `galleria` → **Settings** (menu in alto).
2. Nel menu a sinistra: **Environment Variables**.
3. Nel campo **Key** scrivi esattamente: `DATABASE_URL`
4. Nel campo **Value** incolla la stringa copiata.
5. Lascia spuntati **Production**, **Preview** e **Development**.
6. Clicca **Save**.
7. Ripeti i punti 3–6 solo se hai anche la stringa diretta: **Key** = `DATABASE_URL_UNPOOLED`.
8. Vai su **Deployments** → **tre puntini `⋯`** sull'ultimo deploy → **Redeploy** → conferma.

> Se la password contiene caratteri come `@ : / # ?`, vanno scritti in forma codificata (`@` → `%40`). In caso di dubbio, ricopia la stringa dal provider senza modificarla.

---

## Verifica finale

1. Apri nel browser: `https://IL-TUO-PROGETTO.vercel.app/api/health`
2. Devi vedere: `{"ok":true,"variable":"DATABASE_URL"}` (oppure `"POSTGRES_URL"` se hai usato il Percorso A).
3. Apri la home `https://IL-TUO-PROGETTO.vercel.app`: l'avviso giallo sparisce e puoi creare la prima galleria.

Se non torna `{"ok":true}`, la risposta contiene anche un blocco `deployment` con **ambiente** (`production`/`preview`), **commit** e **quali variabili il deploy vede**. È il modo più veloce per capire se stai guardando un deploy vecchio: copia e incolla quella risposta e il problema si vede subito.

## Se non funziona

| Cosa vedi su `/api/health` | Cosa significa | Cosa fare |
| --- | --- | --- |
| `503` "Database non configurato" | La variabile non è arrivata al deploy | Controlla di aver fatto **Redeploy** dopo il salvataggio; verifica che il nome sia esattamente `DATABASE_URL` (maiuscolo) e che siano spuntati tutti e 3 gli ambienti |
| `500` "Connessione al database non riuscita" | La stringa è sbagliata o il database non accetta connessioni | Ricopia la stringa dal provider, aggiungi `?sslmode=require`, controlla password codificata |
| `500` "tabelle assenti e non creabili" | L'utente del database non può creare tabelle | Su Supabase incolla `drizzle/0000_init.sql` in **SQL Editor** → **Run**; su Neon esegui `DATABASE_URL_UNPOOLED="..." npm run db:push` |
| La pagina dice ancora "database non configurato" ma health è `ok` | Stai guardando un deploy vecchio | Apri il dominio del deploy in cima a **Deployments** |

## Cose che non devi fare

- Non serve creare tabelle a mano: le crea l'app al primo accesso (`ensureSchema`), in modo idempotente.
- Non serve aggiungere `DATABASE_URL` se hai usato il Percorso A: il codice legge già `POSTGRES_URL`.
- Non incollare mai la password nel codice, in un file committato o in una chat.
- Non serve rifare tutto se cambi solo il titolo di una galleria: il database è già collegato.

Per i dettagli tecnici (pooled vs diretta, `db:push`, troubleshooting dei log di build) c'è `DEPLOY_VERCEL.md`.
