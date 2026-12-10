"use client";

import { RgaMapContainer, ZOOM } from "@/features/rga-map";
import type { Coordinates } from "@/shared/types";

import type { RisqueTerritoire } from "../domain/risque-territoire";

interface CarteRisqueProps {
  centre: Coordinates;
  echelle: RisqueTerritoire["echelle"];
}

/** Carte d'aléa du site, en lecture seule, cadrée sur le territoire. */
export function CarteRisque({ centre, echelle }: CarteRisqueProps) {
  return (
    <RgaMapContainer
      center={centre}
      zoom={ZOOM[echelle]}
      variant="minimal"
      readOnly
      showLegend
      showMarker
      height="320px"
    />
  );
}
