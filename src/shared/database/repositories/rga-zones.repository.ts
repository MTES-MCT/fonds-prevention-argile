import { sql } from "drizzle-orm";
import { db } from "../client";
import type { BdnbAleaArgile } from "@/shared/adapters/bdnb";
import type { GeometrieParcelle } from "@/shared/adapters/cadastre";

// Plusieurs zones peuvent répondre : la plus contraignante d'abord (fort > moyen > faible).
const PLUS_FORT_D_ABORD = sql`ORDER BY CASE alea WHEN 'fort' THEN 1 WHEN 'moyen' THEN 2 WHEN 'faible' THEN 3 END LIMIT 1`;

/**
 * Repository pour les zones d'aléa RGA (PostGIS).
 * SQL brut via db.execute() : Drizzle ne connaît pas les fonctions spatiales.
 */
class RgaZonesRepository {
  /** Aléa de la zone qui contient le point (WGS84), null hors de toute zone. */
  async findAleaByCoordinates(lon: number, lat: number): Promise<BdnbAleaArgile> {
    const result = await db.execute<{ alea: string }>(sql`
      SELECT alea FROM rga_zones
      WHERE ST_Intersects(geom, ST_SetSRID(ST_MakePoint(${lon}, ${lat}), 4326))
      ${PLUS_FORT_D_ABORD}
    `);

    return (result[0]?.alea as BdnbAleaArgile) ?? null;
  }

  /** Aléa le plus fort parmi les zones qui recouvrent la parcelle, null si aucune ne la touche. */
  async findAleaByParcelle(geometrie: GeometrieParcelle): Promise<BdnbAleaArgile> {
    // ST_DWithin à 0 et non ST_Intersects : entre deux polygones, GEOS lève sur les zones invalides de la table.
    const result = await db.execute<{ alea: string }>(sql`
      SELECT alea FROM rga_zones
      WHERE ST_DWithin(geom, ST_SetSRID(ST_GeomFromGeoJSON(${JSON.stringify(geometrie)}), 4326), 0)
      ${PLUS_FORT_D_ABORD}
    `);

    return (result[0]?.alea as BdnbAleaArgile) ?? null;
  }
}

export const rgaZonesRepository = new RgaZonesRepository();
