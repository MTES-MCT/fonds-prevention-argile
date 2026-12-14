"use client";

import { useId, useState } from "react";
import type { VulnerabiliteTopDepartement } from "@/features/backoffice/administration/vulnerabilite/domain/types/vulnerabilite-stats.types";
import { repartirParDepartement } from "@/features/backoffice/administration/vulnerabilite/domain/repartition-departements";
import { DEPARTEMENTS_ELIGIBLES_RGA } from "@/shared/constants/rga.constants";

const LIGNES_REPLIEES = 20;

const cadre = {
  backgroundColor: "var(--background-default-grey)",
  border: "1px solid var(--border-default-grey)",
};
const aDroite = { textAlign: "right" } as const;

const nombre = (valeur: number) => valeur.toLocaleString("fr-FR");

interface SimulationsParDepartementCardProps {
  departements: VulnerabiliteTopDepartement[] | null;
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

  const { lignes, total, horsPilotes, partHorsPilotes } = repartirParDepartement(departements ?? []);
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
            Données Matomo : visites ayant affiché un résultat de vulnérabilité, anonymes comprises. Une visite qui
            touche plusieurs départements ou plusieurs pages compte plusieurs fois : le total peut différer des
            simulations réalisées. Taux : part de ce total.
          </span>
        </h2>
      </div>

      {total === 0 ? (
        <p className="fr-px-2w fr-pb-2w fr-mt-2w fr-mb-0 fr-text--sm" style={{ color: "var(--text-mention-grey)" }}>
          Aucune donnée disponible.
        </p>
      ) : (
        <>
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
                    <tfoot>
                      <tr style={{ fontWeight: 700 }}>
                        <th scope="row" className="fr-text--sm">
                          Total ({lignes.length} département{lignes.length > 1 ? "s" : ""})
                        </th>
                        <td className="fr-text--sm" style={aDroite}>
                          {nombre(total)}
                        </td>
                        <td className="fr-text--sm" style={aDroite}>
                          100 %
                        </td>
                      </tr>
                      <tr style={{ fontWeight: 700 }}>
                        <th scope="row" className="fr-text--sm">
                          Hors des {DEPARTEMENTS_ELIGIBLES_RGA.length} départements pilotes
                        </th>
                        <td className="fr-text--sm" style={aDroite}>
                          {nombre(horsPilotes)}
                        </td>
                        <td className="fr-text--sm" style={aDroite}>
                          {nombre(partHorsPilotes)} %
                        </td>
                      </tr>
                    </tfoot>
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
