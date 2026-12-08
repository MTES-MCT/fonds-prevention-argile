import type { StructureLocale } from "./structure-locale";

/** Ce que le bandeau du bas de l'affiche générique annonce : qui contacter, et comment. */
export interface BandeauAffiche {
  titre: string;
  contact: string;
  logo: string | null;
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
const MARGE_BANDEAU = 28;
const LARGEUR_LOGO = 78;
const ESPACE_LOGO = 14;

export interface MiseEnPageBandeau {
  tailleTitre: number;
  tailleContact: number;
  marge: number;
  largeurLogo: number;
  espaceLogo: number;
}

export function miseEnPageBandeau(bandeau: BandeauAffiche): MiseEnPageBandeau {
  const largeurTexte = PAGE_AFFICHE.largeur - 2 * MARGE_BANDEAU - (bandeau.logo ? LARGEUR_LOGO + ESPACE_LOGO : 0);

  return {
    tailleTitre: tailleSurUneLigne(bandeau.titre, largeurTexte, 16),
    tailleContact: tailleSurUneLigne(bandeau.contact, largeurTexte, 11),
    marge: MARGE_BANDEAU,
    largeurLogo: LARGEUR_LOGO,
    espaceLogo: ESPACE_LOGO,
  };
}
