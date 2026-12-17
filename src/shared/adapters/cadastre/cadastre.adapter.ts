/**
 * Adapter pour le module cadastre de l'API Carto (IGN).
 * Documentation : https://apicarto.ign.fr/api/doc/cadastre
 */

import { z } from "zod";
import type { ParcelleCadastre } from "./cadastre.types";

const API_CARTO_PARCELLE_URL = "https://apicarto.ign.fr/api/cadastre/parcelle";

// L'appel se fait pendant que l'usager attend le résultat de son clic : au-delà, l'appelant se passe du cadastre.
const DELAI_MAX_MS = 3000;

const Position = z.array(z.number()).min(2);
const Anneau = z.array(Position).min(4);

const Geometrie = z.discriminatedUnion("type", [
  z.object({ type: z.literal("Polygon"), coordinates: z.array(Anneau).min(1) }),
  z.object({ type: z.literal("MultiPolygon"), coordinates: z.array(z.array(Anneau).min(1)).min(1) }),
]);

const Reponse = z.object({
  features: z.array(z.object({ geometry: Geometrie, properties: z.object({ idu: z.string() }) })),
});

/**
 * Parcelle qui contient le point (WGS84), ou null si le cadastre n'en connaît pas à cet endroit.
 * Lève si l'API ne répond pas à temps, répond en erreur ou rend autre chose qu'un contour.
 */
export async function fetchParcelleAuPoint(lon: number, lat: number): Promise<ParcelleCadastre | null> {
  // POST et non GET : les coordonnées d'un logement ne passent pas dans une URL, donc pas dans des journaux d'accès.
  const response = await fetch(API_CARTO_PARCELLE_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ geom: { type: "Point", coordinates: [lon, lat] }, source_ign: "PCI" }),
    signal: AbortSignal.timeout(DELAI_MAX_MS),
  });

  if (!response.ok) {
    throw new Error(`Erreur API Carto cadastre: ${response.status}`);
  }

  const { features } = Reponse.parse(await response.json());
  const [parcelle] = features;
  return parcelle ? { idu: parcelle.properties.idu, geometrie: parcelle.geometry } : null;
}
