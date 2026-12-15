import { Suspense } from "react";
import { redirect } from "next/navigation";
import { destinationSiDejaConnecte } from "@/features/auth";
import ConnexionProConnectClient from "./components/ConnexionProConnectClient";
import Loading from "../../loading";

export const metadata = {
  title: "Connexion Agent - Fonds Prévention Argile",
  description: "Connexion pour les agents publics via ProConnect au service Fonds Prévention Argile",
};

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
