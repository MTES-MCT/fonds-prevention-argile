import Link from "next/link";
import type { LigneHistoriqueCatnat } from "@/features/seo/catnat/domain";

import { CatnatHistorique } from "./CatnatHistorique";

interface CatnatTableCommuneProps {
  lignes: LigneHistoriqueCatnat[];
  nomCommune: string;
  codeDepartement: string;
}

/**
 * Composant pour afficher l'historique des catastrophes naturelles d'une commune
 */
export function CatnatTableCommune({ lignes, nomCommune, codeDepartement }: CatnatTableCommuneProps) {
  if (lignes.length === 0) {
    return null;
  }

  return (
    <section className="fr-py-6w">
      <div className="fr-container">
        <div className="fr-grid-row fr-grid-row--gutters">
          {/* Colonne gauche : Titre et description */}
          <div className="fr-col-12 fr-col-md-5">
            <h2 className="fr-h3 fr-mb-2w">
              Historique des catastrophes naturelles à {nomCommune} ({codeDepartement})
            </h2>
            <p className="fr-text--sm fr-mb-2w">
              Depuis plus de 10 ans, les épisodes de sécheresse intense se multiplient, entraînant des mouvements
              répétés des sols argileux. Même si votre logement n'a pas encore été touché par le RGA, le risque sur
              votre territoire augmente de jour en jour.
            </p>
            <p className="fr-text--sm fr-mb-2w">Intervenez avant que les dommages ne soient trop important.</p>
            <Link
              href="https://www.georisques.gouv.fr/risques/retrait-gonflement-des-argiles"
              target="_blank"
              rel="noopener noreferrer"
              className="fr-link fr-link--icon-right fr-icon-external-link-line">
              Plus d'informations sur Géorisques
            </Link>
          </div>

          {/* Colonne droite : Bandeau, légende et tableau */}
          <div className="fr-col-12 fr-col-md-7">
            <CatnatHistorique lignes={lignes} nomCommune={nomCommune} />
          </div>
        </div>
      </div>
    </section>
  );
}
