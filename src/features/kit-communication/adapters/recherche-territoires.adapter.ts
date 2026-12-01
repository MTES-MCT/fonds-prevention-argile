import { chercherDepartements, departementParCode, departementsDuCodePostal } from "../domain/departements-kit";
import type { TerritoireKit } from "../domain/territoire";

const GEO_API_URL = "https://geo.api.gouv.fr";
const CHAMPS_COMMUNE = "nom,code,codesPostaux,codeDepartement";
const CHAMPS_EPCI = "nom,code,codesDepartements";

// L'API Géo met parfois plus de dix secondes à répondre : au-delà, la recherche est déclarée indisponible.
const DELAI_MAX_MS = 10_000;

export const LONGUEUR_MIN_RECHERCHE = 2;

export interface RechercheTerritoires {
  /** Départements trouvés sans réseau, à proposer tout de suite. */
  departements: TerritoireKit[];
  /** Liste complète, communes et intercommunalités comprises ; absente quand la saisie ne désigne qu'un département. */
  suite?: Promise<TerritoireKit[]>;
}

interface CommuneGeo {
  nom: string;
  code: string;
  codesPostaux?: string[];
  codeDepartement?: string;
}

interface EpciGeo {
  nom: string;
  code: string;
  codesDepartements?: string[];
}

function depuisCommune(commune: CommuneGeo, codePostal?: string): TerritoireKit {
  return {
    type: "commune",
    nom: commune.nom,
    code: commune.code,
    codePostal: codePostal ?? commune.codesPostaux?.[0],
    codesDepartement: commune.codeDepartement ? [commune.codeDepartement] : [],
  };
}

function depuisEpci(epci: EpciGeo): TerritoireKit {
  return { type: "epci", nom: epci.nom, code: epci.code, codesDepartement: epci.codesDepartements ?? [] };
}

async function lire<T>(chemin: string, signal?: AbortSignal): Promise<T[]> {
  let minuteur: ReturnType<typeof setTimeout> | undefined;
  const delai = new Promise<never>((_, rejeter) => {
    minuteur = setTimeout(() => rejeter(new Error("API Géo : délai dépassé")), DELAI_MAX_MS);
  });

  try {
    const reponse = await Promise.race([fetch(`${GEO_API_URL}${chemin}`, { signal }), delai]);
    if (!reponse.ok) {
      throw new Error(`API Géo : ${reponse.status}`);
    }
    return (await reponse.json()) as T[];
  } finally {
    clearTimeout(minuteur);
  }
}

/** Communes du code postal, suivies de leur département : en Corse, lui seul dit lequel des deux. */
async function completerCodePostal(
  codePostal: string,
  departements: TerritoireKit[],
  signal?: AbortSignal
): Promise<TerritoireKit[]> {
  const communes = await lire<CommuneGeo>(`/communes?codePostal=${codePostal}&fields=${CHAMPS_COMMUNE}`, signal);
  const codes = [...new Set(communes.map((commune) => commune.codeDepartement))];
  const desCommunes = codes.flatMap((code) => (code ? (departementParCode(code) ?? []) : []));

  return [
    ...communes.map((commune) => depuisCommune(commune, codePostal)),
    ...(desCommunes.length > 0 ? desCommunes : departements),
  ];
}

/** Départements, communes puis intercommunalités : une des deux sources en panne ne masque pas l'autre. */
async function completerNom(
  recherche: string,
  departements: TerritoireKit[],
  signal?: AbortSignal
): Promise<TerritoireKit[]> {
  const nom = encodeURIComponent(recherche);
  const [communes, epcis] = await Promise.allSettled([
    lire<CommuneGeo>(`/communes?nom=${nom}&boost=population&limit=5&fields=${CHAMPS_COMMUNE}`, signal),
    lire<EpciGeo>(`/epcis?nom=${nom}&limit=3&fields=${CHAMPS_EPCI}`, signal),
  ]);

  if (communes.status === "rejected" && epcis.status === "rejected") {
    throw communes.reason;
  }
  return [
    ...departements,
    ...(communes.status === "fulfilled" ? communes.value.map((commune) => depuisCommune(commune)) : []),
    ...(epcis.status === "fulfilled" ? epcis.value.map(depuisEpci) : []),
  ];
}

/** Territoires proposés pour une saisie : un nom, un code postal ou un code de département. */
export function rechercherTerritoires(saisie: string, signal?: AbortSignal): RechercheTerritoires {
  const recherche = saisie.trim();
  if (recherche.length < LONGUEUR_MIN_RECHERCHE) {
    return { departements: [] };
  }
  if (/^\d{5}$/.test(recherche)) {
    const departements = departementsDuCodePostal(recherche);
    return { departements, suite: completerCodePostal(recherche, departements, signal) };
  }
  if (/^\d{2,4}$/.test(recherche)) {
    return { departements: departementsDuCodePostal(recherche) };
  }
  if (/^2[ab]$/i.test(recherche)) {
    const departement = departementParCode(recherche);
    return { departements: departement ? [departement] : [] };
  }
  const departements = chercherDepartements(recherche);
  return { departements, suite: completerNom(recherche, departements, signal) };
}
