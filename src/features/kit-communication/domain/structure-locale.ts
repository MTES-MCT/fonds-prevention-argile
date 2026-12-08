import type { LogoStructure } from "./affiches";

/** Structure qui répond aux habitants d'un territoire : ce qu'une collectivité peut publier, rien d'autre. */
export interface StructureLocale {
  nom: string;
  email: string | null;
  telephone: string | null;
  adresse: string | null;
  horaires: string | null;
  /** Secteur couvert, quand plusieurs structures se partagent un département. */
  zone: string | null;
  /** Son logo ou celui de son réseau, posé sur l'affiche quand il est déposé. */
  logo?: LogoStructure | null;
  /** Renseigné à plusieurs sur un territoire : vrai si la structure s'est réparti son département par intercommunalités. */
  sectorisee?: boolean;
}

/** Qui signe l'affiche : la seule structure du territoire, ou l'une de celles qui couvrent tout le département. */
export function structureQuiSigne(structures: StructureLocale[], codeTerritoire: string): StructureLocale | null {
  if (structures.length < 2) return structures[0] ?? null;
  // Réparties par intercommunalités, aucune ne couvre à coup sûr ce territoire : personne ne signe.
  if (structures.some((structure) => structure.sectorisee)) return null;

  // Toujours la même pour un territoire : l'aperçu, le PDF et une réimpression ne se contredisent pas.
  const parNom = [...structures].sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  const rang = Number(codeTerritoire.replace(/\D/g, "")) || 0;
  return parNom[rang % parNom.length];
}

/** Champs entre crochets des messages, et ce qui les remplace quand une seule structure couvre le territoire. */
export function valeursDesChamps(structures: StructureLocale[]): Record<string, string> {
  if (structures.length !== 1) return {};
  const [structure] = structures;

  const valeurs: [string, string | null][] = [
    ["[nom de la structure locale]", structure.nom],
    ["[Nom de la structure locale]", structure.nom],
    ["[numéro]", structure.telephone],
    ["[e-mail]", structure.email],
  ];
  return Object.fromEntries(valeurs.filter((valeur): valeur is [string, string] => Boolean(valeur[1])));
}
