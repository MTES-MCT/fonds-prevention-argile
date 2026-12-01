import { DEPARTEMENTS, toOfficialCodeDepartement } from "@/shared/constants/departements.constants";

import type { TerritoireKit } from "./territoire";

// Le référentiel partagé porte aussi « 20 » (Corse entière) et des collectivités qui ne sont pas des départements.
const HORS_DEPARTEMENTS = new Set(["20", "975", "977", "978", "986", "987", "988"]);

export const DEPARTEMENTS_KIT: TerritoireKit[] = Object.entries(DEPARTEMENTS)
  .filter(([code]) => !code.startsWith("0") && !HORS_DEPARTEMENTS.has(code))
  .map(([code, nom]) => {
    const codeOfficiel = toOfficialCodeDepartement(code);
    return { type: "departement", nom, code: codeOfficiel, codesDepartement: [codeOfficiel] };
  });

function normaliser(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function departementParCode(code: string): TerritoireKit | undefined {
  return DEPARTEMENTS_KIT.find((departement) => departement.code === code.toUpperCase());
}

/** Départements dont le nom, ou l'un de ses mots, commence par la saisie ; le début du nom d'abord. */
export function chercherDepartements(saisie: string, maximum = 3): TerritoireKit[] {
  const recherche = normaliser(saisie);
  if (!recherche) return [];

  return DEPARTEMENTS_KIT.map((departement) => {
    const nom = normaliser(departement.nom);
    const rang = nom.startsWith(recherche) ? 0 : ` ${nom}`.includes(` ${recherche}`) ? 1 : -1;
    return { departement, rang };
  })
    .filter(({ rang }) => rang >= 0)
    .sort((a, b) => a.rang - b.rang || a.departement.nom.localeCompare(b.departement.nom, "fr"))
    .slice(0, maximum)
    .map(({ departement }) => departement);
}

/** Départements que désignent les premiers chiffres d'un code postal : trois chiffres outre-mer, deux Corses pour « 20 ». */
export function departementsDuCodePostal(chiffres: string): TerritoireKit[] {
  if (chiffres.startsWith("20")) {
    return DEPARTEMENTS_KIT.filter(({ code }) => code === "2A" || code === "2B");
  }
  const departement = departementParCode(chiffres.slice(0, /^9[78]/.test(chiffres) ? 3 : 2));
  return departement ? [departement] : [];
}
