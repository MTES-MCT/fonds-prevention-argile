import { CatnatHistorique } from "@/app/(main)/rga/components/catnat";
import content from "@/app/(main)/kit-de-communication/territoire/content/content.json";

import { suiteTitreRisque, type RisqueTerritoire } from "../domain/risque-territoire";
import type { TerritoireKit } from "../domain/territoire";
import { CarteRisque } from "./CarteRisque";

interface RisqueArgileProps {
  territoire: TerritoireKit;
  risque: RisqueTerritoire;
}

function Bandeau({ texte }: { texte: string }) {
  return (
    <div className="fr-notice fr-notice--info fr-notice--no-icon fr-mb-2w">
      <div className="fr-notice__body fr-px-2w">
        <p className="fr-notice__title">{texte}</p>
      </div>
    </div>
  );
}

function AucuneSecheresse({ texte }: { texte: string }) {
  return (
    <div className="flex h-full min-h-48 flex-col items-center justify-center gap-3 rounded-md bg-(--background-alt-grey) fr-p-4w text-center">
      <span className="fr-icon-information-line fr-icon--lg text-(--text-title-blue-france)" aria-hidden="true" />
      <p className="fr-text--lg fr-text--bold fr-mb-0 max-w-md">{texte}</p>
    </div>
  );
}

export function RisqueArgile({ territoire, risque }: RisqueArgileProps) {
  const { risque: textes } = content;
  const libelles = textes[risque.echelle];
  const aucune = risque.historique.length === 0 && risque.total === 0;

  return (
    <section className="fr-py-6w bg-(--background-alt-blue-france)">
      <div className="fr-container">
        <div className="fr-p-3w bg-(--background-default-grey)">
          <div className="fr-grid-row fr-grid-row--gutters">
            <div className="fr-col-12 fr-col-lg-4">
              <h2 className="fr-h5">
                {textes.title}
                {suiteTitreRisque(territoire)}
              </h2>
              <CarteRisque centre={risque.centre} echelle={risque.echelle} />
            </div>
            <div className="fr-col-12 fr-col-lg-8">
              {aucune ? (
                <AucuneSecheresse texte={libelles.aucune} />
              ) : risque.historique.length > 0 ? (
                // Même tableau que la page habitants de la commune : reconnaissances et demandes non reconnues.
                <CatnatHistorique lignes={risque.historique} nomCommune={territoire.nom} />
              ) : (
                <Bandeau texte={`${risque.total} ${risque.total > 1 ? libelles.plusieurs : libelles.un}`} />
              )}
              {risque.echelle !== "commune" && risque.total > 0 && (
                <p className="fr-text--sm fr-mb-0">{textes.detail_par_commune}</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
