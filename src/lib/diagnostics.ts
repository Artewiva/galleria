/**
 * Informazioni diagnostiche sicure: solo presenza/assenza delle variabili e
 * metadati del deploy. Nessun valore, nessuna password.
 */
const VARIABILI_DATABASE = [
  "DATABASE_URL",
  "POSTGRES_URL",
  "DATABASE_URL_UNPOOLED",
  "POSTGRES_URL_UNPOOLED",
] as const;

export type DeploymentInfo = {
  environment: "production" | "preview" | "development" | "locale";
  commit: string | null;
  branch: string | null;
  /** true se la variabile esiste e non è vuota (il valore non viene mai esposto). */
  variables: Record<string, boolean>;
};

export function deploymentInfo(): DeploymentInfo {
  const vercelEnv = process.env.VERCEL_ENV;
  const environment: DeploymentInfo["environment"] =
    vercelEnv === "production" || vercelEnv === "preview" || vercelEnv === "development"
      ? vercelEnv
      : process.env.VERCEL === "1"
        ? "preview"
        : "locale";

  const variables: Record<string, boolean> = {};
  for (const name of VARIABILI_DATABASE) {
    variables[name] = Boolean(process.env[name]?.trim());
  }

  return {
    environment,
    commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
    branch: process.env.VERCEL_GIT_COMMIT_REF ?? null,
    variables,
  };
}

/** Variabili presenti, utile per i messaggi ("ne risulta impostata solo X"). */
export function presentVariables(info: DeploymentInfo = deploymentInfo()) {
  return Object.entries(info.variables)
    .filter(([, present]) => present)
    .map(([name]) => name);
}
