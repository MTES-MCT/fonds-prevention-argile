import { HAUTEUR_BANDEAU_AFFICHE, type LogoStructure } from "./affiches";
import type { StructureLocale } from "./structure-locale";

/** Ce que le bandeau du bas de l'affiche générique annonce : qui contacter, et comment. */
export interface BandeauAffiche {
  titre: string;
  contact: string;
  logo: LogoStructure | null;
}

export interface LibellesBandeau {
  /** Avec `{nom}` : la structure qui couvre seule le territoire. */
  conseiller: string;
  /** Sans structure, ou à plusieurs : la collectivité n'a pas à en choisir une sur l'affiche. */
  neutre: string;
  /** Avec `{numero}`. */
  telephone: string;
  site: string;
}

/** Seule sur le territoire, la structure signe l'affiche ; sinon le bandeau renvoie au site, sans logo. */
export function bandeauAffiche(structures: StructureLocale[], libelles: LibellesBandeau): BandeauAffiche {
  if (structures.length !== 1) return { titre: libelles.neutre, contact: libelles.site, logo: null };
  const [structure] = structures;

  const coordonnees = [
    structure.telephone && libelles.telephone.replace("{numero}", structure.telephone),
    structure.email,
  ].filter(Boolean);

  return {
    titre: libelles.conseiller.replace("{nom}", structure.nom),
    contact: coordonnees.join(" - ") || libelles.site,
    logo: structure.logo ?? null,
  };
}

// Largeur moyenne d'une capitale grasse, en part de la taille du texte.
const LARGEUR_CAPITALE = 0.7;

/** Taille d'un texte en capitales pour qu'il tienne sur une ligne : la taille voulue, réduite si le texte est long. */
export function tailleSurUneLigne(texte: string, largeurDisponible: number, tailleVoulue: number): number {
  const tailleMax = largeurDisponible / (Math.max(texte.length, 1) * LARGEUR_CAPITALE);
  return Math.round(Math.min(tailleVoulue, tailleMax) * 10) / 10;
}

/** Page A4 en points, et mise en page du bandeau : mêmes mesures pour le PDF et pour l'aperçu de la page. */
export const PAGE_AFFICHE = { largeur: 595.28, hauteur: 841.89 };
export const HAUTEUR_BANDEAU = PAGE_AFFICHE.hauteur * HAUTEUR_BANDEAU_AFFICHE;
const MARGE_BANDEAU = 28;
const ESPACE_LOGO = 14;
/** Cartouche blanc du logo : sa hauteur maximale dans le bandeau, sa marge intérieure, et la largeur qu'un logo ne dépasse pas. */
const HAUTEUR_CADRE_LOGO = 0.72;
export const MARGE_CADRE_LOGO = 5;
const LARGEUR_MAX_LOGO = 140;

export interface MiseEnPageBandeau {
  tailleTitre: number;
  tailleContact: number;
  marge: number;
  /** Cartouche du logo, marge intérieure comprise ; nul sans logo. */
  largeurLogo: number;
  hauteurLogo: number;
  espaceLogo: number;
}

/** Cartouche à la forme du logo : aussi haut que possible, et moins haut quand le logo bute sur la largeur maximale. */
function cadreLogo(logo: LogoStructure): { largeurLogo: number; hauteurLogo: number } {
  const rapport = logo.largeur / logo.hauteur;
  const hauteurMax = HAUTEUR_BANDEAU * HAUTEUR_CADRE_LOGO - 2 * MARGE_CADRE_LOGO;
  const largeur = Math.min(hauteurMax * rapport, LARGEUR_MAX_LOGO);

  return {
    largeurLogo: Math.round(largeur + 2 * MARGE_CADRE_LOGO),
    hauteurLogo: Math.round(largeur / rapport + 2 * MARGE_CADRE_LOGO),
  };
}

export function miseEnPageBandeau(bandeau: BandeauAffiche): MiseEnPageBandeau {
  const cadre = bandeau.logo ? cadreLogo(bandeau.logo) : { largeurLogo: 0, hauteurLogo: 0 };
  const largeurTexte = PAGE_AFFICHE.largeur - 2 * MARGE_BANDEAU - (bandeau.logo ? cadre.largeurLogo + ESPACE_LOGO : 0);

  return {
    tailleTitre: tailleSurUneLigne(bandeau.titre, largeurTexte, 16),
    tailleContact: tailleSurUneLigne(bandeau.contact, largeurTexte, 11),
    marge: MARGE_BANDEAU,
    ...cadre,
    espaceLogo: ESPACE_LOGO,
  };
}
