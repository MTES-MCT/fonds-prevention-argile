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
