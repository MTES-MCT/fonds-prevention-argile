import type { RepartitionPilotes } from "@/features/backoffice/administration/acquisition/domain/simulations-departement";
import { DEPARTEMENTS_ELIGIBLES_RGA } from "@/shared/constants/rga.constants";

const nombre = (valeur: number) => valeur.toLocaleString("fr-FR");

interface RepartitionPilotesBarreProps {
  repartition: RepartitionPilotes;
  /** Ce qui est compté, au pluriel : « visites avec un résultat », « simulations »… */
  sujet: string;
  /** Précision de la mesure, propre à chaque simulateur. */
  note: string;
}

/** Part des départements pilotes et des autres, en barre, au-dessus d'un tableau par département. */
export function RepartitionPilotesBarre({ repartition, sujet, note }: RepartitionPilotesBarreProps) {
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
        <div
          style={{
            width: `${repartition.partPilotes}%`,
            backgroundColor: "var(--background-action-high-blue-france)",
          }}
        />
      </div>
      <p className="fr-text--sm fr-mt-1w fr-mb-0 flex flex-wrap gap-x-4">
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
          {DEPARTEMENTS_ELIGIBLES_RGA.length} départements pilotes : {repartition.partPilotes} % (
          {nombre(repartition.pilotes)})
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
