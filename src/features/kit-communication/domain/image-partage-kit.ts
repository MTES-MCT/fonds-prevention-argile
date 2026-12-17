import { imagePartage } from "@/shared/seo/metadata";
import { resumer } from "@/shared/seo/texte";

export const ALT_IMAGE_KIT = "Kit de communication du Fonds Prévention Argile pour les collectivités";

// Une seule image pour toutes les pages du kit, génériques ou propres à un territoire.
export const IMAGE_PARTAGE_KIT = imagePartage("kit-de-communication", ALT_IMAGE_KIT);

// L'accroche d'un outil tient en une ligne de catalogue : trop courte seule pour un aperçu.
export function descriptionPartageOutil(accroche: string): string {
  return resumer(
    `${accroche.replace(/\.$/, "")}. Un outil du kit de communication du Fonds Prévention Argile pour les collectivités.`
  );
}
