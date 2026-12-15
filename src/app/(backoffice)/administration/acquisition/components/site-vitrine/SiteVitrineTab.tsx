"use client";

import { useEffect, useId, useMemo } from "react";
import { DashboardStatCard } from "../../../tableau-de-bord/shared/DashboardStatCard";
import { completerInfobulle } from "../../../tableau-de-bord/shared/format-matomo-value.utils";
import { useDsfrChart } from "@/shared/hooks/useDsfrChart";
import type { Statistiques } from "@/features/backoffice/administration/acquisition/domain/types/statistiques.types";

interface SiteVitrineTabProps {
  stats: Statistiques | null;
  loading: boolean;
}

// undefined : pas encore chargé ; null : Matomo n'a pas répondu pour cette valeur.
function formaterValeurMatomo(valeur: number | null | undefined, suffixe = ""): string {
  if (valeur === undefined) return "...";
  if (valeur === null) return "Indisponible";
  return `${valeur.toLocaleString("fr-FR")}${suffixe}`;
}

export default function SiteVitrineTab({ stats, loading }: SiteVitrineTabProps) {
  const tooltipGraphId = useId();
  const chartLoaded = useDsfrChart("LineChart");

  // Masquer la legende et les tooltips du graphique apres chargement
  useEffect(() => {
    if (!chartLoaded) return;
    const timer = setTimeout(() => {
      const el = document.querySelector("line-chart");
      if (el?.shadowRoot) {
        const style = document.createElement("style");
        style.textContent = `.chart_legend { display: none !important; } .tooltip { display: none !important; }`;
        el.shadowRoot.appendChild(style);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [chartLoaded]);

  const granularite = stats?.granulariteVisites ?? "day";

  // Trier les visites par date
  const visitesTriees = useMemo(() => {
    if (!stats?.visitesParJour?.length) return [];
    return [...stats.visitesParJour].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [stats?.visitesParJour]);

  // Formater les donnees pour le graphique dsfr-chart (format double crochets = multi-series)
  const chartData = useMemo(() => {
    if (!visitesTriees.length) return null;

    // "week"/"month" : chaque point est le début d'une semaine/mois, pas un jour isolé
    const datesFormatees = visitesTriees.map((v) => {
      const libelle =
        granularite === "month"
          ? new Date(v.date).toLocaleDateString("fr-FR", { month: "short", year: "2-digit" })
          : new Date(v.date).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
      // dsfr-chart ne sait pas styler un tronçon : le pas partiel se signale dans son libellé.
      return v.enCours ? `${libelle} (en cours)` : libelle;
    });
    const visitesValues = visitesTriees.map((v) => v.visites);

    return {
      x: `[[${datesFormatees.map((d) => `"${d}"`).join(", ")}]]`,
      y: `[[${visitesValues.join(", ")}]]`,
    };
  }, [visitesTriees, granularite]);

  const labelGranularite = granularite === "week" ? "par semaine" : granularite === "month" ? "par mois" : "par jour";
  const pasEnCours =
    granularite === "week" ? "la semaine en cours" : granularite === "month" ? "le mois en cours" : "aujourd'hui";
  const mentionEnCours = visitesTriees.at(-1)?.enCours ? `. Le dernier point, ${pasEnCours}, est partiel` : "";

  return (
    <div>
      {/* KPIs site vitrine */}
      <h2 className="fr-h4 fr-mb-3w">KPIs site vitrine</h2>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.5rem",
          flexWrap: "wrap",
        }}>
        <div style={{ flex: "1 1 200px", minWidth: 0 }}>
          <DashboardStatCard
            className=""
            value={formaterValeurMatomo(stats?.visiteursUniques)}
            label="Visiteurs uniques"
            variation={stats?.variationVisiteursUniques ?? null}
            loading={loading}
            compact
            tooltip={completerInfobulle(
              "Données Matomo : personnes distinctes sur la période, filtrées par département et partenaire.",
              stats?.visiteursUniquesCalculesLe
            )}
          />
        </div>
        <div style={{ flex: "1 1 200px", minWidth: 0 }}>
          <DashboardStatCard
            className=""
            value={formaterValeurMatomo(stats?.tauxRebond, "%")}
            label="Taux de rebond"
            variation={stats?.variationTauxRebond ?? null}
            variationType="points"
            invertColors
            loading={loading}
            compact
            tooltip="Données Matomo : part des visites avec une seule page vue et sans autre interaction suivie."
          />
        </div>
      </div>

      {/* Graphique evolution des visites */}
      <div
        className="fr-mt-4w"
        style={{
          backgroundColor: "var(--background-default-grey)",
          border: "1px solid var(--border-default-grey)",
        }}>
        <div className="fr-px-2w fr-pt-2w">
          <h2 className="fr-text--lg fr-mb-0" style={{ fontWeight: 700 }}>
            Évolution des visites sur le site vitrine{" "}
            <button aria-describedby={tooltipGraphId} type="button" className="fr-btn--tooltip fr-btn">
              Information
            </button>
            <span className="fr-tooltip fr-placement" id={tooltipGraphId} role="tooltip">
              Données Matomo : visites (et non visiteurs uniques) sur l&apos;ensemble du site
            </span>
          </h2>
          <p className="fr-text--sm fr-mb-0 fr-mt-1v" style={{ color: "var(--text-mention-grey)" }}>
            Visites sur l&apos;ensemble du site, {labelGranularite}
            {mentionEnCours}
          </p>
        </div>
        <div className="fr-p-2w">
          {loading && (
            <p className="fr-text--sm" style={{ color: "var(--text-mention-grey)" }}>
              Chargement...
            </p>
          )}
          {!loading && !chartData && (
            <p className="fr-text--sm" style={{ color: "var(--text-mention-grey)" }}>
              Aucune donnée disponible.
            </p>
          )}
          {!loading && chartData && chartLoaded && (
            <line-chart
              key="visites-chart"
              x={chartData.x}
              y={chartData.y}
              selected-palette="default"
              unit-tooltip="visites"
              name='["Visites"]'
            />
          )}
        </div>
      </div>
    </div>
  );
}
