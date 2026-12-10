import type { TerritoireKit } from "./territoire";

/** Fichier généré par `pnpm kit:generate-territoires`, du plus peuplé au moins peuplé. */
export interface IndexTerritoiresBrut {
  /** [nom, code INSEE, codes postaux séparés par une espace] */
  communes: [string, string, string][];
  /** [nom, code SIREN, codes de département séparés par une espace] */
  epcis: [string, string, string][];
}

export const INDEX_TERRITOIRES_URL = "/data/kit-territoires.json";

/** Intercommunalité de chaque commune (code INSEE → code SIREN) : lu par le serveur seulement, jamais par la recherche. */
export const COMMUNES_EPCI_URL = "/data/kit-communes-epci.json";

interface EntreeCommune {
  cle: string;
  nom: string;
  code: string;
  codesPostaux: string[];
}

interface EntreeEpci {
  cle: string;
  territoire: TerritoireKit;
}

export interface IndexTerritoires {
  communes: EntreeCommune[];
  epcis: EntreeEpci[];
}

/** Forme de comparaison : sans accent ni ponctuation, « st » lu « saint ». */
export function normaliser(texte: string): string {
  return (
    texte
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      // NFD ne décompose pas les ligatures : sans ça, « Marcq-en-Barœul » devenait « marcq en bar ul ».
      .replace(/œ/g, "oe")
      .replace(/æ/g, "ae")
      .replace(/[^a-z0-9]+/g, " ")
      .trim()
      .replace(/\bst(e?)\b/g, "saint$1")
  );
}

/** Territoire dont le nom est la saisie : la touche Entrée le retient, où qu'il soit dans la liste triée. */
export function territoireNomme(territoires: TerritoireKit[], saisie: string): TerritoireKit | undefined {
  const recherche = normaliser(saisie);
  return territoires.find(({ nom }) => normaliser(nom) === recherche);
}

/** Entrées dont le nom est la saisie, puis commence par elle, puis contient un mot qui commence par elle. */
export function classer<T extends { cle: string }>(entrees: T[], saisie: string, maximum: number): T[] {
  const recherche = normaliser(saisie);
  if (!recherche) return [];

  const exacts: T[] = [];
  const debuts: T[] = [];
  const mots: T[] = [];
  for (const entree of entrees) {
    if (entree.cle === recherche) exacts.push(entree);
    else if (entree.cle.startsWith(recherche)) {
      if (debuts.length < maximum) debuts.push(entree);
    } else if (mots.length < maximum && entree.cle.includes(` ${recherche}`)) mots.push(entree);
  }
  return [...exacts, ...debuts, ...mots].slice(0, maximum);
}

export function codeDepartementCommune(codeCommune: string): string {
  return codeCommune.slice(0, /^9[78]/.test(codeCommune) ? 3 : 2);
}

function versTerritoire(commune: EntreeCommune): TerritoireKit {
  return {
    type: "commune",
    nom: commune.nom,
    code: commune.code,
    codesPostaux: commune.codesPostaux,
    codesDepartement: [codeDepartementCommune(commune.code)],
  };
}

export function construireIndex(brut: IndexTerritoiresBrut): IndexTerritoires {
  return {
    communes: brut.communes.map(([nom, code, codesPostaux]) => ({
      cle: normaliser(nom),
      nom,
      code,
      codesPostaux: codesPostaux ? codesPostaux.split(" ") : [],
    })),
    epcis: brut.epcis.map(([nom, code, codesDepartement]) => ({
      cle: normaliser(nom),
      territoire: { type: "epci", nom, code, codesDepartement: codesDepartement ? codesDepartement.split(" ") : [] },
    })),
  };
}

export function chercherCommunes(index: IndexTerritoires, saisie: string, maximum = 6): TerritoireKit[] {
  return classer(index.communes, saisie, maximum).map(versTerritoire);
}

export function communesDuCodePostal(index: IndexTerritoires, codePostal: string): TerritoireKit[] {
  return index.communes.filter((commune) => commune.codesPostaux.includes(codePostal)).map(versTerritoire);
}

export function chercherEpcis(index: IndexTerritoires, saisie: string, maximum = 3): TerritoireKit[] {
  return classer(index.epcis, saisie, maximum).map(({ territoire }) => territoire);
}
