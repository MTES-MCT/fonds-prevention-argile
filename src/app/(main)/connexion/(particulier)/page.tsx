import { Suspense } from "react";
import { redirect } from "next/navigation";
import { destinationSiDejaConnecte } from "@/features/auth";
import ConnexionFranceConnectClient from "./components/ConnexionFranceConnectClient";
import Loading from "../../loading";
import { construireMetadata } from "@/shared/seo/metadata";

export const metadata = construireMetadata({
  titre: "Se connecter",
  description: "Connectez-vous avec FranceConnect pour suivre votre demande d'aide du Fonds Prévention Argile.",
  chemin: "/connexion",
});

// Lit la session : jamais figée au build.
export const dynamic = "force-dynamic";

export default async function ConnexionPage() {
  const destination = await destinationSiDejaConnecte();
  if (destination) redirect(destination);

  return (
    <Suspense fallback={<Loading />}>
      <ConnexionFranceConnectClient />
    </Suspense>
  );
}
