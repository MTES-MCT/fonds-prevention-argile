"use client";

import { useId, useState } from "react";
import type { VulnerabiliteDepartementsStats } from "@/features/backoffice/administration/vulnerabilite/domain/types/vulnerabilite-stats.types";
import { repartirParDepartement } from "@/features/backoffice/administration/vulnerabilite/domain/repartition-departements";
import { RepartitionPilotesBarre } from "@/app/(backoffice)/administration/acquisition/components/simulateur/RepartitionPilotesBarre";

const LIGNES_REPLIEES = 20;

const cadre = {
  backgroundColor: "var(--background-default-grey)",
  border: "1px solid var(--border-default-grey)",
};
const aDroite = { textAlign: "right" } as const;

const nombre = (valeur: number) => valeur.toLocaleString("fr-FR");

interface SimulationsParDepartementCardProps {
  departements: VulnerabiliteDepartementsStats | null;
  loading: boolean;
}

export function SimulationsParDepartementCard({ departements, loading }: SimulationsParDepartementCardProps) {
  const tooltipId = useId();
  const tableId = useId();
  const [toutAfficher, setToutAfficher] = useState(false);

  if (loading) {
    return (
      <div className="fr-p-3w" style={cadre}>
        <p className="fr-text--lg fr-mb-0" style={{ color: "var(--text-mention-grey)" }}>
          Chargement...
        </p>
      </div>
    );
  }

  const { lignes, total, pilotes, eligiblesFonds, sansDepartement } = repartirParDepartement(
    departements ?? { parDepartement: [], eligiblesFonds: 0, sansDepartement: 0 }
  );
  const lignesAffichees = toutAfficher ? lignes : lignes.slice(0, LIGNES_REPLIEES);

  return (
    <div style={cadre}>
      <div className="fr-px-2w fr-pt-2w">
        <h2 className="fr-text--lg fr-mb-0" style={{ fontWeight: 700 }}>
          Simulations par département{" "}
          <button aria-describedby={tooltipId} type="button" className="fr-btn--tooltip fr-btn">
            Information
          </button>
          <span className="fr-tooltip fr-placement" id={tooltipId} role="tooltip">
            Simulations menées jusqu'au résultat sur la période, une par résultat enregistré (comme « Simulations
            réalisées »). Taux : part du total des départements.
          </span>
        </h2>
        {total > 0 && (
          <p className="fr-text--sm fr-mb-0">
            Total :{" "}
            <strong>
              {nombre(total)} simulation{total > 1 ? "s" : ""}
            </strong>{" "}
            dans {lignes.length} département{lignes.length > 1 ? "s" : ""}
            {sansDepartement > 0 && `, et ${nombre(sansDepartement)} sans département connu`}
          </p>
        )}
      </div>

      {total === 0 ? (
        <p className="fr-px-2w fr-pb-2w fr-mt-2w fr-mb-0 fr-text--sm" style={{ color: "var(--text-mention-grey)" }}>
          Aucune donnée disponible.
        </p>
      ) : (
        <>
          {pilotes && (
            <RepartitionPilotesBarre
              repartition={pilotes}
              sujet="simulations"
              premiereSerie={{
                libelle: "Pouvant mener à un dossier (zone forte, maison non mitoyenne, département pilote)",
                ...eligiblesFonds,
              }}
              note="Seuls l'aléa, la mitoyenneté et le département sont connus de ce simulateur : les autres critères d'éligibilité (propriété, revenus, assurance…) restent à vérifier."
            />
          )}
          <div className="fr-table fr-mb-0 fr-px-4v fr-mb-2w">
            <div className="fr-table__wrapper">
              <div className="fr-table__container">
                <div className="fr-table__content">
                  <table id={tableId}>
                    <caption className="sr-only">Simulations par département</caption>
                    <thead>
                      <tr>
                        <th scope="col">Départements</th>
                        <th scope="col" style={aDroite}>
                          Simulations
                        </th>
                        <th scope="col" style={aDroite}>
                          Taux
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {lignesAffichees.map((l) => (
                        <tr key={l.codeDepartement}>
                          <td className="fr-text--sm">
                            {l.codeDepartement} {l.nomDepartement}
                            {l.pilote && (
                              <span className="fr-badge fr-badge--sm fr-badge--blue-ecume fr-ml-1w">Pilote</span>
                            )}
                          </td>
                          <td className="fr-text--sm" style={aDroite}>
                            {nombre(l.simulations)}
                          </td>
                          <td className="fr-text--sm" style={aDroite}>
                            {nombre(l.part)} %
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
          {lignes.length > LIGNES_REPLIEES && (
            <div className="fr-px-2w fr-pb-2w">
              <button
                type="button"
                className="fr-btn fr-btn--tertiary fr-btn--sm"
                aria-expanded={toutAfficher}
                aria-controls={tableId}
                onClick={() => setToutAfficher((v) => !v)}>
                {toutAfficher
                  ? `Afficher les ${LIGNES_REPLIEES} premiers`
                  : `Afficher les ${lignes.length} départements`}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
