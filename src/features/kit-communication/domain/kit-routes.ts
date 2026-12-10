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
export const OUTILS_LIVRES: readonly string[] = [
  "panneaupocket",
  "reseaux",
  "bulletin",
  "article",
  "campagne",
  "affiche",
  "banniere",
  "qrcode",
  "videos",
  "integrer",
  "reunion",
  "presentation",
  "webinaire",
  "langage",
  "temoignages",
];

// Fiche de chaque outil dans la base Notion « Tout le kit de communication », où mène un outil non livré.
export const FICHES_NOTION_OUTILS: Readonly<Record<string, string>> = {
  panneaupocket:
    "https://fonds-prevention-argile.notion.site/Panneau-Pocket-et-IntraMuros-35e68d71969180ef8411df6769767ccf",
  reseaux: "https://fonds-prevention-argile.notion.site/Posts-r-seaux-sociaux-35668d71969180ee8969d05e2fb71c94",
  bulletin: "https://fonds-prevention-argile.notion.site/Bulletin-municipal-35668d719691802592fdf54d7a086850",
  article: "https://fonds-prevention-argile.notion.site/Article-pour-votre-site-35668d719691801393a9f13cce6c6821",
  campagne: "https://fonds-prevention-argile.notion.site/Campagne-mail-3db68d719691805cbb15f44255fb4e09",
  affiche: "https://fonds-prevention-argile.notion.site/Affiche-3e968d7196918053872ae0d518e234ba",
  flyers: "https://fonds-prevention-argile.notion.site/Flyers-35e68d7196918058ad44ceef5bdaff55",
  banniere: "https://fonds-prevention-argile.notion.site/Banni-re-mail-36f68d71969180f3928df021c7517368",
  visuels: "https://fonds-prevention-argile.notion.site/Visuels-35668d719691802f876fee2da066092f",
  qrcode: "https://fonds-prevention-argile.notion.site/QR-code-36468d7196918010aca7dd8ae48b6bdc",
  videos:
    "https://fonds-prevention-argile.notion.site/Vid-os-p-dagogiques-au-sujet-du-RGA-35668d71969180bbadeed9c4fca53e92",
  integrer:
    "https://fonds-prevention-argile.notion.site/Int-grer-le-simulateur-sur-un-site-web-35668d7196918095b789de7f1588d8a8",
  reunion: "https://fonds-prevention-argile.notion.site/R-union-publique-38768d719691808e9438c804850e0f8a",
  presentation: "https://fonds-prevention-argile.notion.site/Pr-sentation-longue-38e68d719691803fae69d3a16fe2a883",
  communique: "https://fonds-prevention-argile.notion.site/Communiqu-de-presse-36468d7196918098a6c6ec2f097bbbf1",
  webinaire: "https://fonds-prevention-argile.notion.site/Invitation-webinaire-36868d71969180a7ad9bdfbc6c6f9aaa",
  langage:
    "https://fonds-prevention-argile.notion.site/l-ments-de-langage-et-vulgarisation-36868d71969180e4a9aff4c296523281",
  temoignages: "https://fonds-prevention-argile.notion.site/T-moignages-37368d719691803b90d2c10984c7af56",
};

/** Page d'un outil, pour un territoire ou générique ; tant qu'elle n'est pas livrée, sa fiche Notion. */
export function urlOutilKit(outil: string, territoire?: TerritoireKit | null): string {
  if (!OUTILS_LIVRES.includes(outil)) return FICHES_NOTION_OUTILS[outil] ?? KIT_ACCES_URL;
  return territoire ? `${urlKitTerritoire(territoire)}/outils/${outil}` : `${KIT_COLLECTIVITES_URL}/outils/${outil}`;
}

/** Vrai pour une adresse qui sort du site : une fiche Notion, ou `/kit`, qui redirige vers Notion. */
export function quitteLeSite(url: string): boolean {
  return url === KIT_ACCES_URL || /^https?:\/\//.test(url);
}

// Lien de la visio, sans inscription, repris du prototype : un raccourci, à remplacer par l'adresse directe.
export const KIT_WEBINAIRE_URL = "http://shorturl.at/eERsq";
