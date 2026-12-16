"use client";

import type { EtapeSortie } from "@/features/backoffice/administration/simulations/domain/simulations-stats.types";

interface EliminationParEtapeTableProps {
  etapes: EtapeSortie[];
  loading: boolean;
}

const nombre = (n: number) => n.toLocaleString("fr-FR");
const DROITE = { textAlign: "right" } as const;

/** Par question du simulateur : combien de simulations y arrivent encore éligibles, et combien elle en élimine. */
export function EliminationParEtapeTable({ etapes, loading }: EliminationParEtapeTableProps) {
  const aDesValeurs = etapes.some((etape) => etape.nombre > 0);

  return (
    <div className="bg-(--background-default-grey)" style={{ border: "1px solid var(--border-default-grey)" }}>
      <div className="fr-px-3w fr-pt-3w">
        <h2 className="fr-h5 fr-mb-1v">Élimination par question</h2>
        <p className="fr-text--sm fr-mb-0 text-(--text-mention-grey)">
          Dans l&apos;ordre du simulateur. Le taux rapporte les simulations éliminées par une question à celles
          qu&apos;aucune question précédente n&apos;avait éliminées. Un appartement est compté au type de logement, même
          si le résultat ne s&apos;affiche qu&apos;après l&apos;adresse.
        </p>
      </div>

      {loading && <p className="fr-px-3w fr-py-2w fr-text--sm fr-mb-0 text-(--text-mention-grey)">Chargement...</p>}
      {!loading && !aDesValeurs && (
        <p className="fr-px-3w fr-py-2w fr-text--sm fr-mb-0 text-(--text-mention-grey)">
          Aucune simulation non éligible sur la période.
        </p>
      )}
      {!loading && aDesValeurs && (
        <div className="fr-table fr-mb-0 fr-px-3w fr-pb-2w">
          <div className="fr-table__wrapper">
            <div className="fr-table__container">
              <div className="fr-table__content">
                <table>
                  <caption className="sr-only">Simulations éliminées par question du simulateur</caption>
                  <thead>
                    <tr>
                      <th scope="col">Question</th>
                      <th scope="col" style={DROITE}>
                        Encore éligibles à l&apos;arrivée
                      </th>
                      <th scope="col" style={DROITE}>
                        Éliminées
                      </th>
                      <th scope="col" style={DROITE}>
                        Taux d&apos;élimination
                      </th>
                      <th scope="col" style={DROITE}>
                        Part des non éligibles
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {etapes.map((etape) => (
                      <tr key={etape.etape}>
                        <th scope="row" style={{ fontWeight: 400 }}>
                          {etape.label}
                        </th>
                        <td style={DROITE}>{nombre(etape.arrivees)}</td>
                        <td style={DROITE}>{nombre(etape.nombre)}</td>
                        <td style={DROITE}>
                          {etape.tauxElimination === null ? "—" : `${nombre(etape.tauxElimination)} %`}
                        </td>
                        <td style={DROITE}>{etape.pourcentage} %</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
