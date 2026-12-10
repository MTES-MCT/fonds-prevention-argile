import { DEPARTEMENTS, toOfficialCodeDepartement } from "@/shared/constants/departements.constants";

import { classer, normaliser } from "./index-territoires";
import type { TerritoireKit } from "./territoire";

// Le référentiel partagé porte aussi « 20 » (Corse entière) et des collectivités qui ne sont pas des départements.
const HORS_DEPARTEMENTS = new Set(["20", "975", "977", "978", "986", "987", "988"]);

export const DEPARTEMENTS_KIT: TerritoireKit[] = Object.entries(DEPARTEMENTS)
  .filter(([code]) => !code.startsWith("0") && !HORS_DEPARTEMENTS.has(code))
  .map(([code, nom]): TerritoireKit => {
    const codeOfficiel = toOfficialCodeDepartement(code);
    return { type: "departement", nom, code: codeOfficiel, codesDepartement: [codeOfficiel] };
  });

const PAR_NOM = [...DEPARTEMENTS_KIT]
  .sort((a, b) => a.nom.localeCompare(b.nom, "fr"))
  .map((territoire) => ({ cle: normaliser(territoire.nom), territoire }));

export function departementParCode(code: string): TerritoireKit | undefined {
  return DEPARTEMENTS_KIT.find((departement) => departement.code === code.toUpperCase());
}

/** Départements dont le nom, ou l'un de ses mots, commence par la saisie ; le début du nom d'abord. */
export function chercherDepartements(saisie: string, maximum = 3): TerritoireKit[] {
  return classer(PAR_NOM, saisie, maximum).map(({ territoire }) => territoire);
}

/** Départements que désignent les premiers chiffres d'un code postal : trois chiffres outre-mer, deux Corses pour « 20 ». */
export function departementsDuCodePostal(chiffres: string): TerritoireKit[] {
  if (chiffres.startsWith("20")) {
    return DEPARTEMENTS_KIT.filter(({ code }) => code === "2A" || code === "2B");
  }
  const departement = departementParCode(chiffres.slice(0, /^9[78]/.test(chiffres) ? 3 : 2));
  return departement ? [departement] : [];
}
