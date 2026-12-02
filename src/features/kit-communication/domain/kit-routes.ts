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

// Outils dont la page est livrée : y ajouter un identifiant suffit à y faire mener tous ses liens.
export const OUTILS_LIVRES: readonly string[] = ["panneaupocket", "reseaux", "bulletin", "campagne"];

/** Page d'un outil, pour un territoire ou générique ; tant qu'elle n'est pas livrée, le kit Notion. */
export function urlOutilKit(outil: string, territoire?: TerritoireKit | null): string {
  if (!OUTILS_LIVRES.includes(outil)) return KIT_ACCES_URL;
  return territoire ? `${urlKitTerritoire(territoire)}/outils/${outil}` : `${KIT_COLLECTIVITES_URL}/outils/${outil}`;
}

// Adresse d'inscription reprise du prototype : un raccourci, à remplacer par l'adresse directe.
export const KIT_WEBINAIRE_URL = "http://shorturl.at/eERsq";
