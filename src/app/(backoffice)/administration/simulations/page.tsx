import { checkAgentAccess, ROUTES } from "@/features/auth";
import { AccesNonAutoriseAdmin } from "@/shared/components";
import { peutVoirSimulationsParCommune } from "@/features/backoffice/administration/simulations/domain/acces-communes";
import { redirect } from "next/navigation";
import SimulationsPanel from "./components/SimulationsPanel";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Ouverte à tout agent (ADR-0017) : agrégats sans donnée nominative ; le détail par commune reste aux administrateurs (ADR-0059).
export default async function SimulationsPage() {
  const access = await checkAgentAccess();

  if (!access.hasAccess && access.errorCode === "NOT_AUTHENTICATED") {
    redirect(ROUTES.connexion.agent);
  }

  if (!access.hasAccess) {
    return <AccesNonAutoriseAdmin />;
  }

  return <SimulationsPanel peutVoirCommunes={peutVoirSimulationsParCommune(access.user?.role)} />;
}
