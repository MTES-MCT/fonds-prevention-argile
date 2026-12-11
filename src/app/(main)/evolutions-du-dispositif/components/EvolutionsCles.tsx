import { ALEA_COLORS } from "@/features/rga-map/domain/config/rga-map.config";
import { formatMontant } from "@/shared/utils/format.utils";

import content from "../content/content.json";

type Alea = "fort" | "moyen" | "faible";

const { zone, travaux } = content.evolutions;

function AvantApres({ avant, apres, unite }: { avant: string; apres: string; unite: string }) {
  return (
    <p className="fr-mb-0 flex flex-wrap items-baseline gap-x-2">
      <span className="fr-sr-only">Avant : </span>
      <del className="fr-text--sm fr-mb-0 text-(--text-mention-grey)">{avant}</del>
      <span className="fr-icon-arrow-right-line fr-icon--sm text-(--text-mention-grey)" aria-hidden="true" />
      <span className="fr-sr-only">Désormais : </span>
      <strong className="fr-h4 fr-mb-0 text-(--text-title-blue-france)">{apres}</strong>
      <span className="fr-text--xs fr-mb-0 text-(--text-mention-grey)">{unite}</span>
    </p>
  );
}

function BlocZone() {
  return (
    <div className="flex h-full flex-col rounded-lg border border-(--border-default-grey) bg-(--background-default-grey) fr-p-4w">
      <p className="fr-badge fr-badge--new fr-mb-2w">Nouveauté</p>
      <h3 className="fr-h5">
        {zone.numero}. {zone.title}
      </h3>
      <p>{zone.description}</p>

      <ul className="fr-raw-list fr-mb-3w" aria-label="Éligibilité selon le niveau d'aléa">
        {zone.niveaux.map((niveau) => (
          <li
            key={niveau.alea}
            className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded fr-px-2w fr-py-1w fr-mb-1w ${
              niveau.nouveau ? "border-2 border-(--border-active-blue-france)" : "border border-(--border-default-grey)"
            }`}>
            <span
              aria-hidden="true"
              className="inline-block h-6 w-6 shrink-0 rounded"
              style={{ backgroundColor: ALEA_COLORS[niveau.alea as Alea] }}
            />
            <span className="grow font-bold">{niveau.label}</span>
            {niveau.statut === "Éligible" ? (
              <span className="fr-badge fr-badge--success fr-badge--sm">{niveau.statut}</span>
            ) : (
              <span className="fr-badge fr-badge--sm">{niveau.statut}</span>
            )}
            {niveau.nouveau && <span className="fr-badge fr-badge--new fr-badge--sm">Nouveau</span>}
          </li>
        ))}
      </ul>

      <p className="fr-mb-0 mt-auto rounded bg-(--background-alt-blue-france) fr-p-2w">
        <strong className="fr-h3 fr-mb-0 text-(--text-title-blue-france)">{zone.chiffre}</strong> {zone.chiffre_detail}
      </p>
    </div>
  );
}

function BlocTravaux() {
  return (
    <div className="h-full rounded-lg border border-(--border-default-grey) bg-(--background-default-grey) fr-p-4w">
      <p className="fr-badge fr-badge--new fr-mb-2w">Nouveauté</p>
      <h3 className="fr-h5">
        {travaux.numero}. {travaux.title}
      </h3>
      <p>{travaux.description}</p>

      {travaux.taux.map((groupe) => (
        <div key={groupe.title} className="fr-mb-3w">
          <h4 className="fr-text--md fr-mb-1w">{groupe.title}</h4>
          <ul className="fr-raw-list fr-grid-row fr-grid-row--gutters">
            {travaux.tranches.map((tranche) => {
              const valeur = groupe.valeurs[tranche.cle as keyof typeof groupe.valeurs];
              return (
                <li key={tranche.cle} className="fr-col-12 fr-col-sm-4">
                  <div className="rounded bg-(--background-alt-blue-france) fr-p-2w">
                    <p className={`fr-badge fr-badge--sm fr-mb-1w ${tranche.badgeColor}`}>
                      <span aria-hidden="true">{tranche.badge}</span>
                      <span className="fr-sr-only">{tranche.label}</span>
                    </p>
                    <AvantApres avant={`${valeur.avant} %`} apres={`${valeur.apres} %`} unite={travaux.taux_unite} />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      <h4 className="fr-text--md fr-mb-1w">{travaux.plafonds.title}</h4>
      <ul className="fr-raw-list fr-mb-3w">
        {travaux.plafonds.lignes.map((ligne) => (
          <li key={ligne.label} className="rounded bg-(--background-alt-blue-france) fr-p-2w fr-mb-1w">
            <p className="fr-text--sm fr-mb-1v">{ligne.label}</p>
            <AvantApres
              avant={formatMontant(ligne.avant)}
              apres={formatMontant(ligne.apres)}
              unite={travaux.plafonds.unite}
            />
          </li>
        ))}
      </ul>

      <p className="fr-text--sm fr-mb-0 text-(--text-mention-grey)">{travaux.inchange}</p>
    </div>
  );
}

export default function EvolutionsCles() {
  return (
    <section aria-labelledby="evolutions-titre">
      <h2 id="evolutions-titre">{content.evolutions.title}</h2>
      <div className="fr-grid-row fr-grid-row--gutters">
        <div className="fr-col-12 fr-col-lg-5">
          <BlocZone />
        </div>
        <div className="fr-col-12 fr-col-lg-7">
          <BlocTravaux />
        </div>
      </div>
    </section>
  );
}
