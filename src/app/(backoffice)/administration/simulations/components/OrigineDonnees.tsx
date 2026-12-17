const LIBELLES = { base: "Base de données", matomo: "Matomo" } as const;
const COULEURS = { base: "fr-badge--blue-ecume", matomo: "fr-badge--purple-glycine" } as const;

export function BadgeSource({ source }: { source: keyof typeof LIBELLES }) {
  return <span className={`fr-badge fr-badge--sm fr-badge--no-icon ${COULEURS[source]}`}>{LIBELLES[source]}</span>;
}

const jour = (iso: string) =>
  new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

interface OrigineDonneesProps {
  /** Date ISO de la première simulation en base ; `null` si la table est vide, `undefined` pendant le chargement. */
  collecteDepuis: string | null | undefined;
  /** Simulations de la période et des filtres choisis ; `undefined` pendant le chargement. */
  totalPeriode: number | undefined;
}

/** Dit d'où vient chaque chiffre de l'onglet, et pourquoi il peut être vide. */
export function OrigineDonnees({ collecteDepuis, totalPeriode }: OrigineDonneesProps) {
  return (
    <div className="fr-mb-4w">
      {collecteDepuis === null && (
        <div className="fr-alert fr-alert--info fr-mb-2w">
          <h2 className="fr-alert__title">Aucune simulation enregistrée pour l&apos;instant</h2>
          <p>
            Les statistiques de cet onglet se rempliront au fil des simulations faites sur le simulateur
            d&apos;éligibilité. Celles faites avant la mise en service de l&apos;enregistrement ne sont pas reprises.
          </p>
        </div>
      )}
      {collecteDepuis && totalPeriode === 0 && (
        <div className="fr-alert fr-alert--info fr-alert--sm fr-mb-2w">
          <p>Aucune simulation enregistrée sur cette période avec ces filtres.</p>
        </div>
      )}
      <h2 className="fr-text--sm fr-text--bold fr-mb-1v">D&apos;où viennent les chiffres</h2>
      <ul className="fr-text--sm fr-mb-0" style={{ listStyle: "none", paddingLeft: 0 }}>
        <li className="fr-mb-1v">
          <BadgeSource source="base" /> Tous les chiffres, graphiques et tableaux de l&apos;onglet : une ligne sans
          identité par simulation arrivée à un résultat
          {collecteDepuis
            ? `, enregistrée depuis le ${jour(collecteDepuis)}. Une période qui commence avant cette date est incomplète.`
            : "."}
        </li>
        <li>
          <BadgeSource source="matomo" /> Une seule mesure, « Visites avec un résultat », dans la carte « Qualité de la
          collecte » en bas de page : elle sert de point de comparaison et existe même quand la base est vide.
        </li>
      </ul>
    </div>
  );
}
