"use client";

import { useId, useMemo } from "react";
import { StepperStats } from "./StepStatCard";
import { calculerDelaisParEtape } from "@/features/backoffice/administration/demandeurs/domain/delais-etapes";
import type { UserWithParcoursDetails } from "@/features/backoffice";

const BAR_COLORS = ["#E6EEFE", "#DAE6FD", "#CADCFC", "#BCD3FC", "#A3C5FA", "#8AB8F9", "#76ADF8"];

function Effectif({ effectif }: { effectif: number }) {
  if (effectif === 0) return <>aucun demandeur</>;
  return (
    <>
      <strong>{effectif.toLocaleString("fr-FR")}</strong> demandeur{effectif > 1 ? "s" : ""}
    </>
  );
}

interface DelaisMoyensParEtapeProps {
  users: UserWithParcoursDetails[];
}

export function DelaisMoyensParEtape({ users }: DelaisMoyensParEtapeProps) {
  const tooltipId = useId();
  const delais = useMemo(() => calculerDelaisParEtape(users), [users]);

  const max = Math.max(...delais.map((d) => d.jours ?? 0), 1);

  return (
    <div>
      <h3 className="fr-h6 fr-mb-2w">
        Délais moyens par étape{" "}
        <button aria-describedby={tooltipId} type="button" className="fr-btn--tooltip fr-btn">
          Information
        </button>
        <span className="fr-tooltip fr-placement" id={tooltipId} role="tooltip">
          Données base de données. Moyenne en jours, pour les demandeurs non archivés inscrits sur la période qui ont
          franchi le début et la fin de l&apos;étape : sur une période courte, seuls les plus rapides sont comptés. Un
          tiret signale qu&apos;aucun demandeur n&apos;a encore franchi l&apos;étape. Les étapes ne portent pas sur les
          mêmes demandeurs : leur somme n&apos;est pas la durée d&apos;un parcours.
        </span>
      </h3>
      <div
        className="fr-p-3w"
        style={{
          backgroundColor: "var(--background-default-grey)",
          border: "1px solid var(--border-default-grey)",
        }}>
        <StepperStats
          items={delais.map((item, index) => ({
            label: item.label,
            value: item.jours === null ? "—" : item.jours.toLocaleString("fr-FR"),
            suffix: item.jours === null ? undefined : "j",
            fillPercent: ((item.jours ?? 0) / max) * 100,
            // StepperStats impose 5 % de remplissage : sans donnée, la barre doit rester vide.
            color: item.jours === null ? "transparent" : BAR_COLORS[index],
            detail: <Effectif effectif={item.effectif} />,
          }))}
        />
        <p className="fr-text--sm fr-mt-3w fr-mb-1w">
          Sous chaque délai figure le nombre de demandeurs sur lesquels il est calculé : ceux qui ont terminé
          l&apos;étape, c&apos;est-à-dire franchi son début et sa fin. Les demandeurs encore en cours d&apos;étape
          n&apos;y sont pas ; ils sont comptés dans « Nombre de demandes par étape ».
        </p>
        <ul className="fr-text--sm fr-mb-0">
          {delais.map((item) => (
            <li key={item.id}>
              <strong>{item.label}</strong> : {item.definition}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
