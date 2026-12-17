import Link from "next/link";

export default function DatabaseSetupNotice() {
  return (
    <section
      role="alert"
      className="mx-auto my-10 max-w-3xl rounded-2xl border border-[#d9bd8d] bg-[#fffaf0] p-6 text-[#3a3631] shadow-sm"
    >
      <p className="text-xs uppercase tracking-[0.2em] text-[#9a7b4f]">Configurazione necessaria</p>
      <h2 className="mt-2 font-serif text-2xl">Collega un database PostgreSQL</h2>
      <p className="mt-2 leading-relaxed text-[#5d5850]">
        Su Vercel il database del computer locale non è raggiungibile. Aggiungi un database PostgreSQL ospitato
        (per esempio Neon, dal Marketplace Vercel), imposta la variabile <code className="rounded bg-[#f1e9da] px-1.5 py-0.5">DATABASE_URL</code>
        e ridistribuisci il progetto.
      </p>
      <p className="mt-3 text-sm leading-relaxed text-[#5d5850]">
        Dopo aver collegato il database, applica lo schema con <code className="rounded bg-[#f1e9da] px-1.5 py-0.5">npx drizzle-kit push</code> usando la stessa URL.
        Le istruzioni sono nel file <code className="rounded bg-[#f1e9da] px-1.5 py-0.5">DEPLOY_VERCEL.md</code>.
      </p>
      <Link href="/" className="mt-5 inline-block text-sm text-[#9a7b4f] underline underline-offset-4">
        Ricarica la pagina
      </Link>
    </section>
  );
}
