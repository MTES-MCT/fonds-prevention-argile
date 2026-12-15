import type { RepartitionPilotes } from "@/features/backoffice/administration/acquisition/domain/simulations-departement";
import { DEPARTEMENTS_ELIGIBLES_RGA } from "@/shared/constants/rga.constants";

const nombre = (valeur: number) => valeur.toLocaleString("fr-FR");

const COULEUR_PREMIERE_SERIE = "var(--background-action-high-success)";

function Pastille({ couleur }: { couleur: string }) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: "inline-block",
        width: "0.75rem",
        height: "0.75rem",
        marginRight: "0.375rem",
        backgroundColor: couleur,
      }}
    />
  );
}

interface RepartitionPilotesBarreProps {
  repartition: RepartitionPilotes;
  /** Ce qui est compté, au pluriel : « visites avec un résultat », « simulations »… */
  sujet: string;
  /** Précision de la mesure, propre à chaque simulateur. */
  note: string;
  /** Sous-ensemble des pilotes, tracé en tête de barre. */
  premiereSerie?: { libelle: string; nombre: number; part: number };
}

/** Part des départements pilotes et des autres, en barre, au-dessus d'un tableau par département. */
export function RepartitionPilotesBarre({ repartition, sujet, note, premiereSerie }: RepartitionPilotesBarreProps) {
  return (
    <div className="fr-px-2w fr-pt-2w">
      <p className="fr-text--lg fr-mb-1w" style={{ fontWeight: 700 }}>
        {repartition.partHorsPilotes} % des {sujet} viennent de départements hors des{" "}
        {DEPARTEMENTS_ELIGIBLES_RGA.length} pilotes
      </p>
      <div
        aria-hidden="true"
        data-testid="barre-repartition-pilotes"
        style={{
          display: "flex",
          height: "0.75rem",
          overflow: "hidden",
          borderRadius: "0.375rem",
          backgroundColor: "var(--background-contrast-grey)",
        }}>
        {premiereSerie && <div style={{ width: `${premiereSerie.part}%`, backgroundColor: COULEUR_PREMIERE_SERIE }} />}
        <div
          style={{
            width: `${repartition.partPilotes - (premiereSerie?.part ?? 0)}%`,
            backgroundColor: "var(--background-action-high-blue-france)",
          }}
        />
      </div>
      <p className="fr-text--sm fr-mt-1w fr-mb-0 flex flex-wrap gap-x-4">
        {premiereSerie && (
          <span>
            <Pastille couleur={COULEUR_PREMIERE_SERIE} />
            {premiereSerie.libelle} : {premiereSerie.part} % ({nombre(premiereSerie.nombre)})
          </span>
        )}
        <span>
          <span
            aria-hidden="true"
            style={{
              display: "inline-block",
              width: "0.75rem",
              height: "0.75rem",
              marginRight: "0.375rem",
              backgroundColor: "var(--background-action-high-blue-france)",
            }}
          />
          {premiereSerie
            ? `Autres simulations des ${DEPARTEMENTS_ELIGIBLES_RGA.length} départements pilotes : ${repartition.partPilotes - premiereSerie.part} % (${nombre(repartition.pilotes - premiereSerie.nombre)})`
            : `${DEPARTEMENTS_ELIGIBLES_RGA.length} départements pilotes : ${repartition.partPilotes} % (${nombre(repartition.pilotes)})`}
        </span>
        <span>
          <span
            aria-hidden="true"
            style={{
              display: "inline-block",
              width: "0.75rem",
              height: "0.75rem",
              marginRight: "0.375rem",
              backgroundColor: "var(--background-contrast-grey)",
            }}
          />
          Autres départements : {repartition.partHorsPilotes} % ({nombre(repartition.horsPilotes)})
        </span>
      </p>
      <p className="fr-text--xs fr-mb-0" style={{ color: "var(--text-mention-grey)" }}>
        {note}
      </p>
    </div>
  );
}
