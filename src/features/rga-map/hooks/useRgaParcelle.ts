"use client";

import { useEffect } from "react";
import type * as maplibregl from "maplibre-gl";

import { CONTOUR_PARCELLE, LAYER_IDS, SOURCE_IDS } from "../domain/config";
import type { GeometrieParcelle } from "@/shared/adapters/cadastre";

interface UseRgaParcelleOptions {
  map: maplibregl.Map | null;
  /** Contour de la parcelle retenue pour l'aléa, null tant qu'aucun bâtiment n'en a une. */
  contour: GeometrieParcelle | null;
  visible: boolean;
}

type DonneesGeoJson = Parameters<maplibregl.GeoJSONSource["setData"]>[0];

const AUCUN_CONTOUR: DonneesGeoJson = { type: "FeatureCollection", features: [] };

/** Dessine sur la carte le contour de la parcelle qui a servi au calcul de l'aléa (ADR-0057). */
export function useRgaParcelle({ map, contour, visible }: UseRgaParcelleOptions): void {
  useEffect(() => {
    if (!map) return;

    const donnees: DonneesGeoJson =
      contour && visible ? { type: "Feature", geometry: contour, properties: {} } : AUCUN_CONTOUR;

    try {
      const source = map.getSource<maplibregl.GeoJSONSource>(SOURCE_IDS.parcelle);
      if (source) {
        source.setData(donnees);
        return;
      }

      map.addSource(SOURCE_IDS.parcelle, { type: "geojson", data: donnees });
      map.addLayer(
        {
          id: LAYER_IDS.contourParcelle,
          type: "line",
          source: SOURCE_IDS.parcelle,
          paint: {
            "line-color": CONTOUR_PARCELLE.couleur,
            "line-width": CONTOUR_PARCELLE.epaisseur,
            "line-dasharray": [...CONTOUR_PARCELLE.tirets],
          },
        },
        // Sous les bâtiments, pour que leurs points restent lisibles et cliquables.
        map.getLayer(LAYER_IDS.rnbFormes) ? LAYER_IDS.rnbFormes : undefined
      );
    } catch (error) {
      // Le contour n'est qu'une aide de lecture : son échec ne doit pas emporter la carte.
      console.error("[RgaMap] Contour de la parcelle non dessiné:", error);
    }
  }, [map, contour, visible]);
}
