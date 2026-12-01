import { slugTerritoire } from "./territoire-slug";
import type { TerritoireKit } from "./territoire";

export const KIT_COLLECTIVITES_URL = "/kit-de-communication";

export const KIT_TERRITOIRE_URL = `${KIT_COLLECTIVITES_URL}/territoire`;

export const KIT_RETOUR_EXPERIENCE_PUY_DE_DOME_URL = `${KIT_COLLECTIVITES_URL}/retour-experience/puy-de-dome`;

/** Kit d'un territoire ; sans territoire, le kit générique. */
export function urlKitTerritoire(territoire?: TerritoireKit): string {
  return territoire ? `${KIT_TERRITOIRE_URL}/${slugTerritoire(territoire)}` : KIT_TERRITOIRE_URL;
}

// Kit hébergé sur Notion (route /kit) : il porte les outils tant que leurs pages ne sont pas livrées.
export const KIT_ACCES_URL = "/kit";

// Adresse d'inscription reprise du prototype : un raccourci, à remplacer par l'adresse directe.
export const KIT_WEBINAIRE_URL = "http://shorturl.at/eERsq";
