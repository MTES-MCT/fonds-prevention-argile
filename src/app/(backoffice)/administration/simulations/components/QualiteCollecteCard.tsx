"use client";

import { BadgeSource } from "./OrigineDonnees";

interface QualiteCollecteCardProps {
  enBase: number | null;
  /** Visites avec un résultat selon Matomo ; `null` si Matomo n'a pas répondu. */
  matomo: number | null;
  matomoCharge: boolean;
}

const nombre = (n: number) => n.toLocaleString("fr-FR");

/** Rapproche la base et Matomo sur la même période, pour juger si les chiffres de l'onglet sont complets. */
export function QualiteCollecteCard({ enBase, matomo, matomoCharge }: QualiteCollecteCardProps) {
  const valeurMatomo = !matomoCharge ? "…" : matomo === null ? "Indisponible" : nombre(matomo);

  return (
    <div className="fr-p-3w bg-(--background-default-grey)" style={{ border: "1px solid var(--border-default-grey)" }}>
      <h2 className="fr-h5 fr-mb-1v">Qualité de la collecte</h2>
      <p className="fr-text--sm fr-mb-2w text-(--text-mention-grey)">
        Les deux mesures ne comptent pas la même chose : la base enregistre chaque arrivée sur un résultat, Matomo
        compte des visites, en production seulement et hors navigateurs qui bloquent la mesure d&apos;audience. Un écart
        de quelques pour cent est attendu ; une base très en dessous signale un enregistrement en panne, ou une période
        qui commence avant sa mise en service.
      </p>
      <dl className="fr-grid-row fr-grid-row--gutters fr-mb-0">
        <div className="fr-col-12 fr-col-md-6">
          <dt className="fr-text--sm fr-mb-0 text-(--text-mention-grey)">
            Simulations en base <BadgeSource source="base" />
          </dt>
          <dd className="fr-h4 fr-mb-0" style={{ marginLeft: 0 }}>
            {enBase === null ? "…" : nombre(enBase)}
          </dd>
        </div>
        <div className="fr-col-12 fr-col-md-6">
          <dt className="fr-text--sm fr-mb-0 text-(--text-mention-grey)">
            Visites avec un résultat <BadgeSource source="matomo" />
          </dt>
          <dd className="fr-h4 fr-mb-0" style={{ marginLeft: 0 }}>
            {valeurMatomo}
          </dd>
        </div>
      </dl>
    </div>
  );
}
