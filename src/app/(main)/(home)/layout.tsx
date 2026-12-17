import { construireMetadata } from "@/shared/seo/metadata";
import { SITE_DESCRIPTION, SITE_TITRE_ACCUEIL } from "@/shared/seo/site";

// La page d'accueil est un composant client : ses métadonnées vivent dans ce layout.
export const metadata = construireMetadata({ titre: SITE_TITRE_ACCUEIL, description: SITE_DESCRIPTION, chemin: "/" });

export default function AccueilLayout({ children }: { children: React.ReactNode }) {
  return children;
}
