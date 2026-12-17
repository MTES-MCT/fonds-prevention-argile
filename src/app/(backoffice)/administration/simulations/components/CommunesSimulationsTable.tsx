"use client";

import { versCsvCommunesSimulations } from "@/features/backoffice/administration/simulations/domain/export-departements";
import type { SimulationsParCommune } from "@/features/backoffice/administration/simulations/domain/simulations-stats.types";
import type { PeriodeId } from "@/features/backoffice/administration/tableau-de-bord/domain/types/tableau-de-bord.types";

/** Au-delà, la liste complète part dans l'export. */
export const COMMUNES_AFFICHEES = 50;

interface CommunesSimulationsTableProps {
  donnees: SimulationsParCommune | null;
  periodeId: PeriodeId;
  loading: boolean;
  erreur: string | null;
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

/** Simulations par commune, réservées aux administrateurs : une commune à une simulation décrit presque un foyer. */
export function CommunesSimulationsTable({ donnees, periodeId, loading, erreur }: CommunesSimulationsTableProps) {
  const communes = donnees?.communes ?? [];
  const sansCommune = donnees?.sansCommune ?? 0;
  const affichees = communes.slice(0, COMMUNES_AFFICHEES);

  const exporter = () => {
    const date = new Date().toISOString().slice(0, 10);
    telechargerCsv(versCsvCommunesSimulations(communes), `simulations-eligibilite-communes_${periodeId}_${date}.csv`);
  };

  return (
    <div className="bg-(--background-default-grey)" style={{ border: "1px solid var(--border-default-grey)" }}>
      <div className="fr-grid-row fr-grid-row--middle fr-px-3w fr-pt-3w" style={{ justifyContent: "space-between" }}>
        <div className="fr-col">
          <h2 className="fr-h5 fr-mb-1v">
            Simulations par commune <span className="fr-badge fr-badge--sm fr-badge--no-icon">Administrateurs</span>
          </h2>
          <p className="fr-text--sm fr-mb-0 text-(--text-mention-grey)">
            Commune de l&apos;adresse saisie, du plus grand nombre de simulations au plus petit. Dans une petite
            commune, une ligne peut ne décrire qu&apos;un foyer : ce tableau n&apos;est montré qu&apos;aux
            administrateurs et ne se diffuse pas tel quel.
          </p>
        </div>
        <div className="fr-col-auto">
          <button
            type="button"
            className="fr-btn fr-btn--secondary fr-btn--sm fr-btn--icon-left fr-icon-download-line"
            onClick={exporter}
            disabled={communes.length === 0}>
            Exporter en CSV
          </button>
        </div>
      </div>

      {loading && <p className="fr-px-3w fr-py-2w fr-text--sm fr-mb-0 text-(--text-mention-grey)">Chargement...</p>}
      {!loading && erreur && (
        <p className="fr-px-3w fr-py-2w fr-text--sm fr-mb-0 text-(--text-default-error)">{erreur}</p>
      )}
      {!loading && !erreur && communes.length === 0 && (
        <p className="fr-px-3w fr-py-2w fr-text--sm fr-mb-0 text-(--text-mention-grey)">
          Aucune simulation avec une commune sur la période.
        </p>
      )}
      {!loading && affichees.length > 0 && (
        <div className="fr-table fr-mb-0 fr-px-3w fr-pb-2w">
          <div className="fr-table__wrapper">
            <div className="fr-table__container">
              <div className="fr-table__content">
                <table>
                  <caption className="sr-only">Simulations d&apos;éligibilité par commune</caption>
                  <thead>
                    <tr>
                      <th scope="col">Commune</th>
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
                    {affichees.map((ligne) => (
                      <tr key={ligne.codeCommune}>
                        <th scope="row" style={{ fontWeight: 400 }}>
                          {ligne.nomCommune} ({ligne.codeDepartement})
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
      {!loading && (communes.length > COMMUNES_AFFICHEES || sansCommune > 0) && (
        <p className="fr-px-3w fr-pb-3w fr-text--xs fr-mb-0 text-(--text-mention-grey)">
          {communes.length > COMMUNES_AFFICHEES &&
            `Les ${COMMUNES_AFFICHEES} premières communes sur ${nombre(communes.length)} : l'export les contient toutes. `}
          {sansCommune > 0 &&
            `${nombre(sansCommune)} simulation${sansCommune > 1 ? "s" : ""} sans commune (enregistrement antérieur à la commune, ou code écarté), hors du tableau.`}
        </p>
      )}
    </div>
  );
}
