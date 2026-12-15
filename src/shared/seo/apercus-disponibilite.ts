export const APERCUS_PARTAGE_URL = "/apercus-partage";

// Liste d'autorisation : une variable absente ou inconnue ne publie pas l'outil en production.
const ENVIRONNEMENTS_ACTIFS = ["local", "docker", "staging"];

export function estApercusPartageActif(): boolean {
  return ENVIRONNEMENTS_ACTIFS.includes(process.env.NEXT_PUBLIC_APP_ENV ?? "");
}
