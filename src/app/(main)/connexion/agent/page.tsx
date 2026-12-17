import { Suspense } from "react";
import { redirect } from "next/navigation";
import { destinationSiDejaConnecte } from "@/features/auth";
import ConnexionProConnectClient from "./components/ConnexionProConnectClient";
import Loading from "../../loading";
import { construireMetadata } from "@/shared/seo/metadata";

export const metadata = construireMetadata({
  titre: "Connexion agent",
  description: "Connexion pour les agents publics via ProConnect au service Fonds Prévention Argile",
  chemin: "/connexion/agent",
  robots: { index: false, follow: false },
});

// Lit la session : jamais figée au build.
export const dynamic = "force-dynamic";

export default async function ConnexionAgentPage() {
  const destination = await destinationSiDejaConnecte();
  if (destination) redirect(destination);

  return (
    <Suspense fallback={<Loading />}>
      <ConnexionProConnectClient />
    </Suspense>
  );
}
