import type { TerritoireKit } from "../domain/territoire";

const GEO_API_URL = "https://geo.api.gouv.fr";
const CHAMPS_COMMUNE = "nom,code,codesPostaux,codeDepartement";
const CHAMPS_EPCI = "nom,code,codesDepartements";

export const LONGUEUR_MIN_RECHERCHE = 2;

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

function depuisCommune(commune: CommuneGeo): TerritoireKit {
  return {
    type: "commune",
    nom: commune.nom,
    code: commune.code,
    codePostal: commune.codesPostaux?.[0],
    codesDepartement: commune.codeDepartement ? [commune.codeDepartement] : [],
  };
}

function depuisEpci(epci: EpciGeo): TerritoireKit {
  return { type: "epci", nom: epci.nom, code: epci.code, codesDepartement: epci.codesDepartements ?? [] };
}

async function lire<T>(chemin: string, signal?: AbortSignal): Promise<T[]> {
  const reponse = await fetch(`${GEO_API_URL}${chemin}`, { signal });
  if (!reponse.ok) {
    throw new Error(`API Géo : ${reponse.status}`);
  }
  return (await reponse.json()) as T[];
}

/** Communes puis intercommunalités dont le nom correspond, ou communes d'un code postal. */
export async function rechercherTerritoires(saisie: string, signal?: AbortSignal): Promise<TerritoireKit[]> {
  const recherche = saisie.trim();
  if (recherche.length < LONGUEUR_MIN_RECHERCHE) {
    return [];
  }

  if (/^\d{5}$/.test(recherche)) {
    const communes = await lire<CommuneGeo>(`/communes?codePostal=${recherche}&fields=${CHAMPS_COMMUNE}`, signal);
    return communes.map(depuisCommune);
  }

  const nom = encodeURIComponent(recherche);
  const [communes, epcis] = await Promise.all([
    lire<CommuneGeo>(`/communes?nom=${nom}&boost=population&limit=5&fields=${CHAMPS_COMMUNE}`, signal),
    // Les intercommunalités complètent la liste : leur panne ne doit pas masquer les communes.
    lire<EpciGeo>(`/epcis?nom=${nom}&limit=3&fields=${CHAMPS_EPCI}`, signal).catch(() => []),
  ]);

  return [...communes.map(depuisCommune), ...epcis.map(depuisEpci)];
}
