import type { Metadata } from "next";

import { OG_HAUTEUR, OG_LARGEUR, SITE_NAME } from "./site";

export interface ImagePartage {
  /** Chemin depuis la racine du site ou URL absolue. */
  url: string;
  width: number;
  height: number;
  alt: string;
}

export interface OptionsMetadata {
  /** Sans le nom du site : il est ajouté une seule fois, par `titreAvecSite`. */
  titre: string;
  description: string;
  /** Chemin canonique depuis la racine, sans domaine ni paramètre de requête. */
  chemin: string;
  type?: "website" | "article";
  /** Toujours posée explicitement : Next écarte l'image héritée d'un segment parent dès qu'un segment définit `openGraph`. */
  image?: ImagePartage;
  /** Absent : la page est indexable. */
  robots?: Metadata["robots"];
}

// À incrémenter quand une image de partage change : ces routes sont servies en cache longue durée.
const VERSION_IMAGES = "1";

export const IMAGE_PARTAGE_PAR_DEFAUT: ImagePartage = {
  url: `/og/defaut?v=${VERSION_IMAGES}`,
  width: OG_LARGEUR,
  height: OG_HAUTEUR,
  alt: SITE_NAME,
};

// Image servie par `/og/[...image]` : la clé est résolue par `resoudreImagePartage`.
export function imagePartage(cle: string, alt: string): ImagePartage {
  return { url: `/og/${cle}?v=${VERSION_IMAGES}`, width: OG_LARGEUR, height: OG_HAUTEUR, alt };
}

const SUFFIXE_SITE = ` | ${SITE_NAME}`;

// Un titre qui porte déjà le nom du site (contenus JSON) n'est pas doublé.
export function titreAvecSite(titre: string): string {
  const net = titre.trim();
  return net.toLowerCase().includes(SITE_NAME.toLowerCase()) ? net : `${net}${SUFFIXE_SITE}`;
}

// Un seul point de construction : Next remplace `openGraph` et `twitter` en bloc d'un segment à l'autre.
export function construireMetadata({
  titre,
  description,
  chemin,
  type = "website",
  image = IMAGE_PARTAGE_PAR_DEFAUT,
  robots,
}: OptionsMetadata): Metadata {
  const title = titreAvecSite(titre);

  return {
    title,
    description,
    alternates: { canonical: chemin },
    ...(robots ? { robots } : {}),
    openGraph: {
      title,
      description,
      url: chemin,
      siteName: SITE_NAME,
      locale: "fr_FR",
      type,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image.url],
    },
  };
}
