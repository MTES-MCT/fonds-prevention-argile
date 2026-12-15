"use client";

export interface LigneBarre {
  cle: string;
  label: string;
  nombre: number;
  pourcentage: number;
}

interface BarresCardProps {
  titre: string;
  description: string;
  lignes: LigneBarre[];
  loading: boolean;
  /** Message quand aucune ligne n'a de valeur. */
  vide: string;
}

/** Liste de barres horizontales : un libellé, un nombre et sa part. */
export function BarresCard({ titre, description, lignes, loading, vide }: BarresCardProps) {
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
                  {ligne.nombre.toLocaleString("fr-FR")}{" "}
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
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
