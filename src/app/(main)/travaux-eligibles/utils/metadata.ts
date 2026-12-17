import { construireMetadata, imagePartage } from "@/shared/seo/metadata";
import { resumer } from "@/shared/seo/texte";

export const ALT_IMAGE_TRAVAUX = "Travaux éligibles au Fonds Prévention Argile";

interface OptionsTravaux {
  /** Court : le titre de la page est une phrase entière, trop longue pour un aperçu. */
  titre: string;
  texte: string;
  chemin: string;
}

export function metadataTravaux({ titre, texte, chemin }: OptionsTravaux) {
  return construireMetadata({
    titre,
    description: resumer(texte),
    chemin,
    image: imagePartage("travaux-eligibles", ALT_IMAGE_TRAVAUX),
  });
}
