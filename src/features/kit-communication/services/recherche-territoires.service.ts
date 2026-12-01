import { chargerIndexTerritoires } from "../adapters/index-territoires.adapter";
import { chercherDepartements, departementParCode, departementsDuCodePostal } from "../domain/departements-kit";
import { chercherCommunes, chercherEpcis, communesDuCodePostal } from "../domain/index-territoires";
import type { TerritoireKit } from "../domain/territoire";

export const LONGUEUR_MIN_RECHERCHE = 2;

export interface RechercheTerritoires {
  /** Départements, connus sans rien charger : à proposer tout de suite. */
  departements: TerritoireKit[];
  /** Liste complète, communes et intercommunalités comprises ; absente quand la saisie ne désigne qu'un département. */
  suite?: Promise<TerritoireKit[]>;
}

/** À appeler dès que le champ reçoit le focus : la première recherche trouve alors le référentiel déjà là. */
export function prechargerTerritoires(): void {
  chargerIndexTerritoires().catch(() => undefined);
}

/** Communes du code postal, suivies de leur département : en Corse, elles seules disent lequel des deux. */
async function completerCodePostal(codePostal: string, departements: TerritoireKit[]): Promise<TerritoireKit[]> {
  const communes = communesDuCodePostal(await chargerIndexTerritoires(), codePostal);
  const codes = [...new Set(communes.flatMap((commune) => commune.codesDepartement))];
  const desCommunes = codes.flatMap((code) => departementParCode(code) ?? []);

  return [...communes, ...(desCommunes.length > 0 ? desCommunes : departements)];
}

async function completerNom(recherche: string, departements: TerritoireKit[]): Promise<TerritoireKit[]> {
  const index = await chargerIndexTerritoires();
  return [...departements, ...chercherCommunes(index, recherche), ...chercherEpcis(index, recherche)];
}

/** Territoires proposés pour une saisie : un nom, un code postal ou un code de département. */
export function rechercherTerritoires(saisie: string): RechercheTerritoires {
  const recherche = saisie.trim();
  if (recherche.length < LONGUEUR_MIN_RECHERCHE) {
    return { departements: [] };
  }
  if (/^\d{5}$/.test(recherche)) {
    const departements = departementsDuCodePostal(recherche);
    return { departements, suite: completerCodePostal(recherche, departements) };
  }
  if (/^\d{2,4}$/.test(recherche)) {
    return { departements: departementsDuCodePostal(recherche) };
  }
  if (/^2[ab]$/i.test(recherche)) {
    const departement = departementParCode(recherche);
    return { departements: departement ? [departement] : [] };
  }
  const departements = chercherDepartements(recherche, 2);
  return { departements, suite: completerNom(recherche, departements) };
}
