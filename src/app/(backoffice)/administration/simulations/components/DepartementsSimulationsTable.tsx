"use client";

import { versCsvDepartementsSimulations } from "@/features/backoffice/administration/simulations/domain/export-departements";
import type { LigneDepartementSimulations } from "@/features/backoffice/administration/simulations/domain/simulations-stats.types";
import type { PeriodeId } from "@/features/backoffice/administration/tableau-de-bord/domain/types/tableau-de-bord.types";

interface DepartementsSimulationsTableProps {
  departements: LigneDepartementSimulations[];
  sansDepartement: number;
  periodeId: PeriodeId;
  loading: boolean;
}

const nombre = (n: number) => n.toLocaleString("fr-FR");

function telechargerCsv(contenu: string, nomFichier: string) {
  const url = URL.createObjectURL(new Blob([contenu], { type: "text/csv;charset=utf-8" }));
  const lien = document.createElement("a");
  lien.href = url;
  lien.download = nomFichier;
  lien.click();
  URL.revokeObjectURL(url);
}

/** Simulations enregistrées par département, de la plus forte volumétrie à la plus faible. */
export function DepartementsSimulationsTable({
  departements,
  sansDepartement,
  periodeId,
  loading,
}: DepartementsSimulationsTableProps) {
  const exporter = () => {
    const date = new Date().toISOString().slice(0, 10);
    telechargerCsv(versCsvDepartementsSimulations(departements), `simulations-eligibilite_${periodeId}_${date}.csv`);
  };

  return (
    <div className="bg-(--background-default-grey)" style={{ border: "1px solid var(--border-default-grey)" }}>
      <div className="fr-grid-row fr-grid-row--middle fr-px-3w fr-pt-3w" style={{ justifyContent: "space-between" }}>
        <div className="fr-col">
          <h2 className="fr-h5 fr-mb-1v">Simulations par département</h2>
          <p className="fr-text--sm fr-mb-0 text-(--text-mention-grey)">
            Département de l&apos;adresse saisie. Le premier motif est la raison la plus fréquente parmi les simulations
            non éligibles du département.
          </p>
        </div>
        <div className="fr-col-auto">
          <button
            type="button"
            className="fr-btn fr-btn--secondary fr-btn--sm fr-btn--icon-left fr-icon-download-line"
            onClick={exporter}
            disabled={departements.length === 0}>
            Exporter en CSV
          </button>
        </div>
      </div>

      {loading && <p className="fr-px-3w fr-py-2w fr-text--sm fr-mb-0 text-(--text-mention-grey)">Chargement...</p>}
      {!loading && departements.length === 0 && (
        <p className="fr-px-3w fr-py-2w fr-text--sm fr-mb-0 text-(--text-mention-grey)">
          Aucune simulation sur la période.
        </p>
      )}
      {!loading && departements.length > 0 && (
        <div className="fr-table fr-mb-0 fr-px-3w fr-pb-2w">
          <div className="fr-table__wrapper">
            <div className="fr-table__container">
              <div className="fr-table__content">
                <table>
                  <caption className="sr-only">Simulations d&apos;éligibilité par département</caption>
                  <thead>
                    <tr>
                      <th scope="col">Département</th>
                      <th scope="col" style={{ textAlign: "right" }}>
                        Simulations
                      </th>
                      <th scope="col" style={{ textAlign: "right" }}>
                        Éligibles
                      </th>
                      <th scope="col" style={{ textAlign: "right" }}>
                        Taux d&apos;éligibilité
                      </th>
                      <th scope="col">Premier motif d&apos;inéligibilité</th>
                    </tr>
                  </thead>
                  <tbody>
                    {departements.map((ligne) => (
                      <tr key={ligne.codeDepartement}>
                        <th scope="row" style={{ fontWeight: 400 }}>
                          {ligne.nomDepartement} ({ligne.codeDepartement}){" "}
                          {ligne.pilote && <span className="fr-badge fr-badge--sm fr-badge--info">Pilote</span>}
                        </th>
                        <td style={{ textAlign: "right" }}>{nombre(ligne.simulations)}</td>
                        <td style={{ textAlign: "right" }}>{nombre(ligne.eligibles)}</td>
                        <td style={{ textAlign: "right" }}>{ligne.tauxEligibilite} %</td>
                        <td>{ligne.premierMotif ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
      {!loading && sansDepartement > 0 && (
        <p className="fr-px-3w fr-pb-3w fr-text--xs fr-mb-0 text-(--text-mention-grey)">
          {nombre(sansDepartement)} simulation{sansDepartement > 1 ? "s" : ""} sans département connu, hors du tableau.
        </p>
      )}
    </div>
  );
}
