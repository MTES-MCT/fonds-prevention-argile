"use client";

import type { DetailMotif } from "@/features/backoffice/administration/simulations/domain/simulations-stats.types";

export interface LigneBarre {
  cle: string;
  label: string;
  nombre: number;
  pourcentage: number;
  /** Répartitions affichées en dépliant la ligne. */
  details?: DetailMotif[];
}

interface BarresCardProps {
  titre: string;
  description: string;
  lignes: LigneBarre[];
  loading: boolean;
  /** Message quand aucune ligne n'a de valeur. */
  vide: string;
  /** Précision affichée sous les barres. */
  note?: string;
}

const nombre = (n: number) => n.toLocaleString("fr-FR");

function Details({ details }: { details: DetailMotif[] }) {
  return (
    <details className="fr-mt-1w">
      <summary className="fr-text--xs fr-mb-0 text-(--text-action-high-blue-france)" style={{ cursor: "pointer" }}>
        Voir le détail
      </summary>
      {details.map((detail) => (
        <div
          key={detail.titre}
          className="fr-mt-1w fr-pl-2w"
          style={{ borderLeft: "2px solid var(--border-default-grey)" }}>
          <p className="fr-text--xs fr-mb-1v text-(--text-mention-grey)" style={{ fontWeight: 700 }}>
            {detail.titre}
          </p>
          <ul className="fr-mb-0" style={{ listStyle: "none", padding: 0 }}>
            {detail.lignes.map((ligne) => (
              <li
                key={ligne.cle}
                className="fr-grid-row fr-text--xs fr-mb-0"
                style={{ justifyContent: "space-between", gap: "1rem" }}>
                <span>
                  {ligne.label}
                  {ligne.precision && <span className="text-(--text-mention-grey)"> · {ligne.precision}</span>}
                </span>
                <span style={{ whiteSpace: "nowrap" }}>
                  {nombre(ligne.nombre)} <span className="text-(--text-mention-grey)">({ligne.pourcentage} %)</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </details>
  );
}

/** Liste de barres horizontales : un libellé, un nombre et sa part, avec un détail dépliable s'il existe. */
export function BarresCard({ titre, description, lignes, loading, vide, note }: BarresCardProps) {
  const aDesValeurs = lignes.some((ligne) => ligne.nombre > 0);

  return (
    <div
      className="fr-p-3w bg-(--background-default-grey)"
      style={{ border: "1px solid var(--border-default-grey)", height: "100%" }}>
      <h2 className="fr-h5 fr-mb-1v">{titre}</h2>
      <p className="fr-text--sm fr-mb-3w text-(--text-mention-grey)">{description}</p>

      {loading && <p className="fr-text--sm fr-mb-0 text-(--text-mention-grey)">Chargement...</p>}
      {!loading && !aDesValeurs && <p className="fr-text--sm fr-mb-0 text-(--text-mention-grey)">{vide}</p>}
      {!loading && aDesValeurs && (
        <ul className="fr-mb-0" style={{ listStyle: "none", padding: 0 }}>
          {lignes.map((ligne) => (
            <li key={ligne.cle} className="fr-mb-2w">
              <div className="fr-grid-row fr-grid-row--middle" style={{ justifyContent: "space-between" }}>
                <span className="fr-text--sm fr-mb-0">{ligne.label}</span>
                <span className="fr-text--sm fr-mb-0" style={{ fontWeight: 700, whiteSpace: "nowrap" }}>
                  {nombre(ligne.nombre)}{" "}
                  <span className="text-(--text-mention-grey)" style={{ fontWeight: 400 }}>
                    ({ligne.pourcentage} %)
                  </span>
                </span>
              </div>
              <div
                className="bg-(--background-contrast-grey)"
                style={{ height: "0.5rem", borderRadius: "0.25rem", marginTop: "0.25rem" }}>
                <div
                  className="bg-(--background-flat-blue-france)"
                  style={{ height: "100%", width: `${ligne.pourcentage}%`, borderRadius: "0.25rem" }}
                />
              </div>
              {ligne.details && ligne.details.length > 0 && <Details details={ligne.details} />}
            </li>
          ))}
        </ul>
      )}
      {!loading && aDesValeurs && note && (
        <p className="fr-text--xs fr-mt-2w fr-mb-0 text-(--text-mention-grey)">{note}</p>
      )}
    </div>
  );
}
