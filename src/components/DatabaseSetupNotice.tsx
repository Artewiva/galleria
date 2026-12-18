import { presentVariables, type DeploymentInfo } from "@/lib/diagnostics";
import Link from "next/link";

type Props = {
  /** "missing" = variabile assente; "unreachable" = variabile presente ma DB non risponde. */
  variant?: "missing" | "unreachable";
  /** Diagnostica del deploy corrente (solo presenza variabili, mai i valori). */
  info?: DeploymentInfo;
};

function Diagnostics({ variant, info }: { variant: "missing" | "unreachable"; info: DeploymentInfo }) {
  if (info.environment === "locale") return null;

  const present = presentVariables(info);
  const ambiente = info.environment === "production" ? "Production" : info.environment === "preview" ? "Preview" : "Development";

  return (
    <div className="mt-5 rounded-xl border border-[#e8dcc4] bg-white/70 p-4 text-sm leading-relaxed text-[#5d5850]">
      <p className="mb-2 text-xs uppercase tracking-[0.2em] text-[#9a7b4f]">Diagnostica di questo deploy</p>
      <ul className="space-y-1">
        <li>
          Ambiente: <strong>{ambiente}</strong>
          {info.commit ? (
            <>
              {" · commit "}
              <code className="rounded bg-[#f1e9da] px-1.5 py-0.5">{info.commit}</code>
              {info.branch ? ` (${info.branch})` : ""}
            </>
          ) : null}
        </li>
        <li>
          Variabili del database viste:{" "}
          {present.length === 0 ? (
            <strong className="text-red-700">nessuna</strong>
          ) : (
            <strong>{present.join(", ")}</strong>
          )}
        </li>
      </ul>
      {variant === "missing" ? (
        <p className="mt-2">
          Se hai appena salvato la variabile su Vercel, questo deploy è <strong>precedente</strong>: un deploy creato
          prima non riceve le nuove variabili. Vai su <strong>Deployments</strong> → <strong>⋯</strong> →{" "}
          <strong>Redeploy</strong>. Se la variabile non compare nemmeno nella schermata{" "}
          <strong>Settings → Environment Variables</strong> del progetto, non è ancora stata salvata.
        </p>
      ) : (
        <p className="mt-2">
          La variabile c&apos;è ma la connessione non riesce: ricopia la stringa dal provider (password inclusa,
          caratteri speciali codificati) e verifica il parametro <code className="rounded bg-[#f1e9da] px-1.5 py-0.5">?sslmode=require</code>.
        </p>
      )}
    </div>
  );
}

export default function DatabaseSetupNotice({ variant = "missing", info }: Props) {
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
            Le tabelle vengono create automaticamente al primo accesso (non serve eseguire SQL a mano). Trovi la
            procedura passo per passo in{" "}
            <code className="rounded bg-[#f1e9da] px-1.5 py-0.5">GUIDA_VERCEL_SEMPLICE.md</code>.
          </p>
        </>
      )}
      {info ? <Diagnostics variant={variant} info={info} /> : null}
      <Link href="/" className="mt-5 inline-block text-sm text-[#9a7b4f] underline underline-offset-4">
        Ricarica la pagina
      </Link>
    </section>
  );
}
