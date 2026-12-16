export const AUDIT_PAGES_URL = "/audit-pages";

// Liste d'autorisation : une variable absente ou inconnue ne publie pas l'outil en production.
const ENVIRONNEMENTS_ACTIFS = ["local", "docker", "staging"];

export function estAuditPagesActif(): boolean {
  return ENVIRONNEMENTS_ACTIFS.includes(process.env.NEXT_PUBLIC_APP_ENV ?? "");
}
