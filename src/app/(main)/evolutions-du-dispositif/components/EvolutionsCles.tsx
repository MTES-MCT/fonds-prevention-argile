import type { ReactNode } from "react";

import { ALEA_COLORS } from "@/features/rga-map/domain/config/rga-map.config";
import { formatMontant } from "@/shared/utils/format.utils";

import content from "../content/content.json";

type Alea = "fort" | "moyen" | "faible";

const { zone, travaux, avances } = content.evolutions;

function AvantApres({ avant, apres, unite }: { avant: string; apres: string; unite?: string }) {
  return (
    <p className="fr-mb-0 flex flex-wrap items-baseline justify-center gap-x-2">
      <span className="fr-sr-only">Avant : </span>
      <del className="fr-text--sm fr-mb-0 text-(--text-mention-grey)">{avant}</del>
      <span className="fr-icon-arrow-right-line fr-icon--sm text-(--text-mention-grey)" aria-hidden="true" />
      <span className="fr-sr-only">Désormais : </span>
      <strong className="fr-h4 fr-mb-0 text-(--text-title-blue-france)">{apres}</strong>
      {unite && <span className="fr-text--xs fr-mb-0 text-(--text-mention-grey)">{unite}</span>}
    </p>
  );
}

function Evolution({
  id,
  numero,
  title,
  description,
  children,
}: {
  id: string;
  numero: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-titre`}
      className="fr-py-6w border-t border-(--border-default-grey) first:border-t-0">
      <div className="fr-grid-row fr-grid-row--gutters fr-grid-row--middle">
        <div className="fr-col-12 fr-col-md-4">
          <p className="fr-display--xs fr-mb-1w text-(--text-title-blue-france)" aria-hidden="true">
            {numero}
          </p>
          <h2 id={`${id}-titre`} className="fr-h4">
            {title}
          </h2>
          <p className="fr-mb-0">{description}</p>
        </div>
        <div className="fr-col-12 fr-col-md-8">{children}</div>
      </div>
    </section>
  );
}

function VisuelZone() {
  return (
    <div className="fr-grid-row fr-grid-row--gutters fr-grid-row--middle">
      <ul className="fr-raw-list fr-col-12 fr-col-sm-7" aria-label="Éligibilité selon le niveau d'aléa">
        {zone.niveaux.map((niveau) => (
          <li
            key={niveau.alea}
            className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded bg-(--background-default-grey) fr-px-2w fr-py-3v fr-mb-1w ${
              niveau.nouveau ? "border-2 border-(--border-active-blue-france)" : "border border-(--border-default-grey)"
            }`}>
            <span
              aria-hidden="true"
              className="inline-block h-8 w-8 shrink-0 rounded"
              style={{ backgroundColor: ALEA_COLORS[niveau.alea as Alea] }}
            />
            <span className="grow font-bold">{niveau.label}</span>
            <span className={`fr-badge fr-badge--sm ${niveau.statut === "Éligible" ? "fr-badge--success" : ""}`}>
              {niveau.statut}
            </span>
            {niveau.nouveau && <span className="fr-badge fr-badge--new fr-badge--sm">Nouveau</span>}
          </li>
        ))}
      </ul>
      <div className="fr-col-12 fr-col-sm-5 text-center">
        <p className="fr-h1 fr-mb-1w text-(--text-title-blue-france)">{zone.chiffre}</p>
        <p className="fr-text--sm fr-mb-0">{zone.chiffre_detail}</p>
      </div>
    </div>
  );
}

function VisuelTravaux() {
  return (
    <div>
      {travaux.taux.map((groupe) => (
        <div key={groupe.title} className="fr-mb-2w">
          <h3 className="fr-text--md fr-mb-1w">{groupe.title}</h3>
          <ul className="fr-raw-list grid grid-cols-3 gap-2">
            {travaux.tranches.map((tranche) => {
              const valeur = groupe.valeurs[tranche.cle as keyof typeof groupe.valeurs];
              return (
                <li key={tranche.cle} className="rounded bg-(--background-alt-blue-france) fr-p-1w text-center">
                  <span className={`fr-badge fr-badge--sm fr-mb-1v ${tranche.badgeColor}`} aria-hidden="true">
                    {tranche.badge}
                  </span>
                  <span className="fr-sr-only">{tranche.label} : </span>
                  <AvantApres avant={`${valeur.avant}\u00a0%`} apres={`${valeur.apres}\u00a0%`} />
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <p className="fr-text--xs fr-mb-0 text-(--text-mention-grey)">{travaux.taux_legende}</p>

      <h3 className="fr-text--md fr-mt-3w fr-mb-1w">{travaux.plafonds.title}</h3>
      <ul className="fr-raw-list fr-grid-row fr-grid-row--gutters">
        {travaux.plafonds.lignes.map((ligne) => (
          <li key={ligne.label} className="fr-col-12 fr-col-sm-6">
            <div className="rounded bg-(--background-alt-blue-france) fr-p-2w text-center">
              <p className="fr-text--sm fr-mb-1v font-bold">{ligne.label}</p>
              <AvantApres
                avant={formatMontant(ligne.avant)}
                apres={formatMontant(ligne.apres)}
                unite={travaux.plafonds.unite}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function VisuelAvances() {
  return (
    <ol className="fr-raw-list fr-grid-row fr-grid-row--gutters" aria-label="Versements possibles par phase">
      {avances.phases.map((phase, index) => (
        <li key={phase.title} className="fr-col-12 fr-col-sm-6">
          <div className="h-full rounded-lg border-2 border-(--border-active-blue-france) bg-(--background-default-grey) fr-p-3w">
            <p className="fr-text--xs fr-mb-1v uppercase text-(--text-mention-grey)">Phase {index + 1}</p>
            <h3 className="fr-h5 fr-mb-1v">{phase.title}</h3>
            <p className="fr-text--sm fr-mb-2w text-(--text-mention-grey)">{phase.detail}</p>
            <ul className="fr-raw-list flex flex-wrap gap-2">
              {avances.versements.map((versement) => (
                <li key={versement} className="fr-badge fr-badge--success">
                  {versement}
                </li>
              ))}
            </ul>
          </div>
        </li>
      ))}
    </ol>
  );
}

export default function EvolutionsCles() {
  return (
    <>
      <Evolution {...zone}>
        <VisuelZone />
      </Evolution>
      <Evolution {...travaux}>
        <VisuelTravaux />
      </Evolution>
      <Evolution {...avances}>
        <VisuelAvances />
      </Evolution>
    </>
  );
}
