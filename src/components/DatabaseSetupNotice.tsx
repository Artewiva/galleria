import Link from "next/link";

type Props = {
  /** "missing" = variabile assente; "unreachable" = variabile presente ma DB non risponde. */
  variant?: "missing" | "unreachable";
};

export default function DatabaseSetupNotice({ variant = "missing" }: Props) {
  const unreachable = variant === "unreachable";

  return (
    <section
      role="alert"
      className="mx-auto my-10 max-w-3xl rounded-2xl border border-[#d9bd8d] bg-[#fffaf0] p-6 text-[#3a3631] shadow-sm"
    >
      <p className="text-xs uppercase tracking-[0.2em] text-[#9a7b4f]">Configurazione necessaria</p>
      <h2 className="mt-2 font-serif text-2xl">
        {unreachable ? "Il database non risponde" : "Collega un database PostgreSQL"}
      </h2>
      {unreachable ? (
        <>
          <p className="mt-2 leading-relaxed text-[#5d5850]">
            La variabile <code className="rounded bg-[#f1e9da] px-1.5 py-0.5">DATABASE_URL</code> è impostata ma la
            connessione al PostgreSQL fallisce. Controlla che la stringa sia completa (utente, password, host, porta,
            database) e che includa i parametri SSL richiesti dal provider, ad esempio{" "}
            <code className="rounded bg-[#f1e9da] px-1.5 py-0.5">?sslmode=require</code>.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-[#5d5850]">
            Su Vercel: <strong>Settings → Environment Variables</strong>, poi <strong>Deployments → Redeploy</strong> per
            applicare il nuovo valore. Verifica l&apos;esito su{" "}
            <code className="rounded bg-[#f1e9da] px-1.5 py-0.5">/api/health</code>.
          </p>
        </>
      ) : (
        <>
          <p className="mt-2 leading-relaxed text-[#5d5850]">
            Su Vercel il database del computer locale non è raggiungibile. Aggiungi un database PostgreSQL ospitato
            (per esempio Neon dal Marketplace Vercel o Supabase), imposta la variabile{" "}
            <code className="rounded bg-[#f1e9da] px-1.5 py-0.5">DATABASE_URL</code> e ridistribuisci il progetto.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-[#5d5850]">
            Dopo aver collegato il database, applica lo schema con{" "}
            <code className="rounded bg-[#f1e9da] px-1.5 py-0.5">npm run db:push</code> (oppure incolla{" "}
            <code className="rounded bg-[#f1e9da] px-1.5 py-0.5">drizzle/0000_init.sql</code> nell&apos;SQL editor del
            provider). Le istruzioni complete sono in{" "}
            <code className="rounded bg-[#f1e9da] px-1.5 py-0.5">DEPLOY_VERCEL.md</code>.
          </p>
        </>
      )}
      <Link href="/" className="mt-5 inline-block text-sm text-[#9a7b4f] underline underline-offset-4">
        Ricarica la pagina
      </Link>
    </section>
  );
}
