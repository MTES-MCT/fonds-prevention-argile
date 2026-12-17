/** Contour d'une parcelle en GeoJSON (WGS84), tel que le rend l'API Carto. */
export type GeometrieParcelle =
  { type: "Polygon"; coordinates: number[][][] } | { type: "MultiPolygon"; coordinates: number[][][][] };

export interface ParcelleCadastre {
  /** Identifiant de la parcelle : commune, préfixe, section et numéro (« 36044000AK0449 »). */
  idu: string;
  geometrie: GeometrieParcelle;
}
