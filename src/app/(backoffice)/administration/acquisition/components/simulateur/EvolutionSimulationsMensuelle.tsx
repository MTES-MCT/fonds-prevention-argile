"use client";

import { useId, useMemo, useState } from "react";
import { useDsfrChart } from "@/shared/hooks/useDsfrChart";
import {
  libelleMois,
  type PointEvolutionSimulations,
} from "@/features/backoffice/administration/acquisition/domain/evolution-simulations";

interface EvolutionSimulationsMensuelleProps {
  /** null tant que la série n'est pas chargée, ou quand Matomo n'a pas répondu. */
  points: PointEvolutionSimulations[] | null;
  loading: boolean;
  erreur?: boolean;
  onReessayer?: () => void;
}

const SERIES = [
  { nom: "Visites avec un résultat", valeur: (p: PointEvolutionSimulations) => p.total },
  { nom: "Visites avec un résultat éligible", valeur: (p: PointEvolutionSimulations) => p.eligibles },
] as const;

const cadre = {
  backgroundColor: "var(--background-default-grey)",
  border: "1px solid var(--border-default-grey)",
};

/** Deux courbes par mois depuis la première mesure Matomo : visites avec un résultat, et celles au résultat éligible. */
export default function EvolutionSimulationsMensuelle({
  points,
  loading,
  erreur = false,
  onReessayer,
}: EvolutionSimulationsMensuelleProps) {
  const chartLoaded = useDsfrChart("LineChart");
  const idBase = useId();
  const tooltipId = `${idBase}-info`;
  const [masquees, setMasquees] = useState<Set<string>>(new Set());

  const seriesVisibles = useMemo(() => SERIES.filter((s) => !masquees.has(s.nom)), [masquees]);
  const aDesVisites = Boolean(points?.some((p) => p.total > 0));

  const chartData = useMemo(() => {
    if (!points || !aDesVisites || seriesVisibles.length === 0) return null;
    const labels = points.map((p) => libelleMois(p.mois));
    return {
      x: JSON.stringify(seriesVisibles.map(() => labels)),
      y: JSON.stringify(seriesVisibles.map((s) => points.map(s.valeur))),
      name: JSON.stringify(seriesVisibles.map((s) => s.nom)),
    };
  }, [points, aDesVisites, seriesVisibles]);

  const basculer = (nom: string) =>
    setMasquees((prec) => {
      const suivant = new Set(prec);
      if (suivant.has(nom)) suivant.delete(nom);
      else suivant.add(nom);
      return suivant;
    });

  const depuis = points?.length ? ` depuis ${libelleMois(points[0].mois, "long")}` : "";

  return (
    <div style={cadre}>
      <div className="fr-px-2w fr-pt-2w">
        <h2 className="fr-text--lg fr-mb-0" style={{ fontWeight: 700 }}>
          Évolution des simulations par mois{" "}
          <button aria-describedby={tooltipId} type="button" className="fr-btn--tooltip fr-btn">
            Information
          </button>
          <span className="fr-tooltip fr-placement" id={tooltipId} role="tooltip">
            Données Matomo, anonymes comprises : visites ayant affiché un résultat, avec ou sans création de compte.
            Même mesure que l&apos;entonnoir. La courbe commence au premier mois où Matomo a enregistré des évènements.
          </span>
        </h2>
        <p className="fr-text--xs fr-mb-0" style={{ color: "var(--text-mention-grey)" }}>
          Mois complets{depuis}, mois en cours exclu. Suit le département et le partenaire, pas la période.
        </p>
      </div>

      <div className="fr-p-2w">
        {loading && (
          <p className="fr-text--sm fr-mb-0" style={{ color: "var(--text-mention-grey)" }}>
            Chargement...
          </p>
        )}

        {!loading && erreur && (
          <>
            <div className="fr-alert fr-alert--error fr-alert--sm" role="alert">
              <p>L&apos;évolution des simulations n&apos;a pas pu être chargée.</p>
            </div>
            {onReessayer && (
              <button type="button" className="fr-btn fr-btn--secondary fr-btn--sm fr-mt-2w" onClick={onReessayer}>
                Réessayer
              </button>
            )}
          </>
        )}

        {!loading && !erreur && !aDesVisites && (
          <p className="fr-text--sm fr-mb-0" style={{ color: "var(--text-mention-grey)" }}>
            Aucune visite avec un résultat sur les mois complets.
          </p>
        )}

        {!loading && !erreur && aDesVisites && (
          <>
            <fieldset className="fr-fieldset fr-mb-1w">
              <legend className="fr-fieldset__legend fr-sr-only">Courbes affichées</legend>
              {SERIES.map((serie, i) => (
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

            {!chartData && (
              <p className="fr-text--sm fr-mb-0" style={{ color: "var(--text-mention-grey)" }}>
                Aucune courbe sélectionnée.
              </p>
            )}
            {chartData && !chartLoaded && (
              <p className="fr-text--sm fr-mb-0" style={{ color: "var(--text-mention-grey)" }}>
                Chargement...
              </p>
            )}
            {chartData && chartLoaded && (
              <line-chart
                key={`${chartData.x}-${chartData.name}`}
                x={chartData.x}
                y={chartData.y}
                selected-palette="categorical"
                unit-tooltip="visites"
                name={chartData.name}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}
