"use client";

import { useId, useMemo, useState } from "react";
import { useDsfrChart } from "@/shared/hooks/useDsfrChart";
import type { EvolutionDemandeurs as EvolutionDemandeursType } from "@/shared/utils/evolution-temporelle";

interface EvolutionDemandeursProps {
  evolution: EvolutionDemandeursType;
}

export function EvolutionDemandeurs({ evolution }: EvolutionDemandeursProps) {
  const chartLoaded = useDsfrChart("LineChart");

  const idBase = useId();
  const [masquees, setMasquees] = useState<Set<string>>(new Set());
  const seriesVisibles = useMemo(
    () => evolution.series.filter((s) => !masquees.has(s.nom)),
    [evolution.series, masquees]
  );

  const basculer = (nom: string) =>
    setMasquees((prec) => {
      const suivant = new Set(prec);
      if (suivant.has(nom)) suivant.delete(nom);
      else suivant.add(nom);
      return suivant;
    });

  const chartData = useMemo(() => {
    if (evolution.labels.length === 0 || seriesVisibles.length === 0) return null;
    return {
      x: JSON.stringify(seriesVisibles.map(() => evolution.labels)),
      y: JSON.stringify(seriesVisibles.map((s) => s.counts)),
      name: JSON.stringify(seriesVisibles.map((s) => s.nom)),
    };
  }, [evolution.labels, seriesVisibles]);

  const pas = { jour: "jour", semaine: "semaine (lundi)", mois: "mois" }[evolution.granularite];
  const enCours = { jour: "le jour", semaine: "la semaine", mois: "le mois" }[evolution.granularite];
  const mentionEnCours = evolution.dernierPasEnCours
    ? `. Le dernier point est ${enCours} en cours : il est partiel`
    : "";
  const sousTitre = `Comptes créés, dossiers d'éligibilité et demandes de paiement du diagnostic acceptés par la DDT, par ${pas}${mentionEnCours}`;

  return (
    <div className="fr-mb-6w">
      <h2 className="fr-h4 fr-mb-1w">Évolution des demandeurs et des dossiers</h2>
      <p className="fr-text-mention--grey fr-mb-2w">{sousTitre}</p>

      <fieldset className="fr-fieldset fr-mb-1w">
        <legend className="fr-fieldset__legend fr-sr-only">Courbes affichées</legend>
        {evolution.series.map((serie, i) => (
          <div key={serie.nom} className="fr-fieldset__element fr-fieldset__element--inline">
            <div className="fr-checkbox-group fr-checkbox-group--sm">
              <input
                type="checkbox"
                id={`${idBase}-serie-${i}`}
                checked={!masquees.has(serie.nom)}
                onChange={() => basculer(serie.nom)}
              />
              <label className="fr-label" htmlFor={`${idBase}-serie-${i}`}>
                {serie.nom}
              </label>
            </div>
          </div>
        ))}
      </fieldset>

      <div
        style={{
          backgroundColor: "var(--background-default-grey)",
          border: "1px solid var(--border-default-grey)",
        }}>
        <div className="fr-p-2w">
          {!chartData && (
            <p className="fr-text--sm" style={{ color: "var(--text-mention-grey)" }}>
              {seriesVisibles.length === 0 ? "Aucune courbe sélectionnée." : "Aucune donnée disponible."}
            </p>
          )}
          {chartData && !chartLoaded && (
            <p className="fr-text--sm" style={{ color: "var(--text-mention-grey)" }}>
              Chargement...
            </p>
          )}
          {chartData && chartLoaded && (
            <line-chart
              key={chartData.x}
              x={chartData.x}
              y={chartData.y}
              selected-palette="categorical"
              name={chartData.name}
            />
          )}
        </div>
      </div>
    </div>
  );
}
