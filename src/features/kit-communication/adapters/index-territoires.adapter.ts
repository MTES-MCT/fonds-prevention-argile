import {
  INDEX_TERRITOIRES_URL,
  construireIndex,
  type IndexTerritoires,
  type IndexTerritoiresBrut,
} from "../domain/index-territoires";

let chargement: Promise<IndexTerritoires> | null = null;

/** Charge une fois le référentiel des communes et intercommunalités ; un échec n'est pas retenu, pour pouvoir réessayer. */
export function chargerIndexTerritoires(): Promise<IndexTerritoires> {
  chargement ??= fetch(INDEX_TERRITOIRES_URL)
    .then((reponse) => {
      if (!reponse.ok) throw new Error(`Référentiel des territoires : ${reponse.status}`);
      return reponse.json() as Promise<IndexTerritoiresBrut>;
    })
    .then(construireIndex)
    .catch((erreur: unknown) => {
      chargement = null;
      throw erreur;
    });
  return chargement;
}
