import { SimulateurFormulaire } from "@/features/simulateur";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ROUTES } from "@/features/auth/domain/value-objects/configs/routes.config";
import { aDejaUneSimulation } from "@/features/parcours/core/services/ma-simulation.service";
import { construireMetadata } from "@/shared/seo/metadata";

export const metadata = construireMetadata({
  titre: "Simulateur d'éligibilité",
  description:
    "Répondez à quelques questions sur votre maison : en quelques minutes, découvrez si elle peut bénéficier de l'aide de l'État contre les dégâts liés aux argiles.",
  chemin: "/simulateur",
});

export default async function SimulateurPage() {
  // Une simulation par compte : le demandeur qui en a déjà une la corrige au lieu
  // d'en créer une seconde. Sans cette garde, les 14 CTA vers /simulateur seraient
  // autant de portes d'entrée pour écraser silencieusement son dossier.
  if (await aDejaUneSimulation()) {
    redirect(ROUTES.particulier.maSimulation);
  }

  return (
    <div className="fr-container">
      <nav role="navigation" className="fr-breadcrumb fr-mb-2w" aria-label="vous êtes ici :">
        <button className="fr-breadcrumb__button" aria-expanded="false" aria-controls="breadcrumb-rga">
          Voir le fil d'Ariane
        </button>
        <div className="fr-collapse" id="breadcrumb-rga">
          <ol className="fr-breadcrumb__list">
            <li>
              <Link className="fr-breadcrumb__link" href="/">
                Accueil
              </Link>
            </li>
            <li>
              <span className="fr-breadcrumb__link" aria-current="page">
                Simulateur d'éligibilité
              </span>
            </li>
          </ol>
        </div>
      </nav>
      <SimulateurFormulaire />
    </div>
  );
}
