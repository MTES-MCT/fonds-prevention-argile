import content from "@/app/(main)/kit-de-communication/territoire/content/content.json";

import {
  NB_SECHERESSES_AFFICHEES,
  dateArrete,
  suiteTitreRisque,
  type RisqueTerritoire,
} from "../domain/risque-territoire";
import type { TerritoireKit } from "../domain/territoire";
import { CarteRisque } from "./CarteRisque";

interface RisqueArgileProps {
  territoire: TerritoireKit;
  risque: RisqueTerritoire;
}

export function RisqueArgile({ territoire, risque }: RisqueArgileProps) {
  const { risque: textes } = content;
  const libelles = textes[risque.echelle];
  const affichees = risque.secheresses.slice(0, NB_SECHERESSES_AFFICHEES);

  return (
    <section className="fr-py-6w bg-(--background-alt-blue-france)">
      <div className="fr-container">
        <div className="fr-p-3w bg-(--background-default-grey)">
          <div className="fr-grid-row fr-grid-row--gutters">
            <div className="fr-col-12 fr-col-lg-6">
              <h2 className="fr-h5">
                {textes.title}
                {suiteTitreRisque(territoire)}
              </h2>
              <CarteRisque centre={risque.centre} echelle={risque.echelle} />
            </div>
            <div className="fr-col-12 fr-col-lg-6">
              <div className="fr-notice fr-notice--info fr-notice--no-icon fr-mb-2w">
                <div className="fr-notice__body fr-px-2w">
                  <p className="fr-notice__title">
                    {risque.total === 0
                      ? libelles.aucune
                      : `${risque.total} ${risque.total > 1 ? libelles.plusieurs : libelles.un}`}
                  </p>
                </div>
              </div>
              {risque.echelle !== "commune" && risque.total > 0 && (
                <p className="fr-text--sm fr-mb-0">{textes.detail_par_commune}</p>
              )}
              {affichees.length > 0 && (
                <div className="fr-table fr-table--sm fr-table--bordered fr-mb-0">
                  <div className="fr-table__wrapper">
                    <div className="fr-table__container">
                      <div className="fr-table__content">
                        <table>
                          <caption className="fr-sr-only">{textes.table.caption}</caption>
                          <thead>
                            <tr>
                              <th scope="col">{textes.table.code_nor}</th>
                              <th scope="col">{textes.table.libelle}</th>
                              <th scope="col">{textes.table.debut}</th>
                              <th scope="col">{textes.table.journal_officiel}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {affichees.map((secheresse, rang) => (
                              <tr key={`${secheresse.dateDebut}-${secheresse.datePublicationJo}-${rang}`}>
                                <td>{secheresse.codeNor ?? <span aria-label={textes.table.non_disponible}>—</span>}</td>
                                <td>{textes.table.secheresse}</td>
                                <td>{dateArrete(secheresse.dateDebut)}</td>
                                <td>{dateArrete(secheresse.datePublicationJo)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              {risque.secheresses.length > affichees.length && (
                <p className="fr-hint-text fr-mt-1w fr-mb-0">
                  {affichees.length} {textes.plus_recentes} {risque.secheresses.length}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
