import { construireMetadata, imagePartage } from "@/shared/seo/metadata";
import { resumer } from "@/shared/seo/texte";

export const ALT_IMAGE_SIGNES = "Signes à surveiller sur une maison touchée par le retrait-gonflement des argiles";

interface OptionsSigne {
  titre: string;
  texte: string;
  chemin: string;
}

export function metadataSigne({ titre, texte, chemin }: OptionsSigne) {
  return construireMetadata({
    titre,
    description: resumer(texte),
    chemin,
    image: imagePartage("signes-a-surveiller", ALT_IMAGE_SIGNES),
  });
}
