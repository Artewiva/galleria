import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // `pg` resta un pacchetto esterno al bundle: è un modulo CommonJS con
  // dipendenze native/opzionali e, se venisse impacchettato, la raccolta dei
  // dati delle pagine API (`Collecting page data`) può fallire sul builder
  // Vercel invece di eseguire il codice così com'è su Node.
  serverExternalPackages: ["pg"],
};

export default nextConfig;
