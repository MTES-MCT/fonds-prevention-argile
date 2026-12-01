/** Chemins du backoffice : ses rangées de navigation s'y affichent, le menu public non. */
export const BACKOFFICE_PREFIXES = ["/administration", "/espace-agent"];

export function estCheminBackoffice(pathname: string): boolean {
  return BACKOFFICE_PREFIXES.some((prefixe) => pathname.startsWith(prefixe));
}
