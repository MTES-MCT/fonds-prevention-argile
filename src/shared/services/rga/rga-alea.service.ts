import { rgaZonesRepository } from "@/shared/database/repositories";
import { fetchParcelleAuPoint, type GeometrieParcelle } from "@/shared/adapters/cadastre";
import type { BdnbAleaArgile } from "@/shared/adapters/bdnb";

// Bornes approximatives de la France metropolitaine (WGS84)
const FRANCE_BOUNDS = {
  minLon: -5.5,
  maxLon: 10.0,
  minLat: 41.0,
  maxLat: 51.5,
};

/** D'où vient l'aléa retenu : sa parcelle, le point faute de parcelle, ou le point faute de cadastre. */
export type OrigineAlea = "parcelle" | "point_sans_parcelle" | "point_cadastre_indisponible";

export interface ReleveAlea {
  /** Aléa retenu pour le logement : le plus fort de sa parcelle, à défaut celui du point. */
  alea: BdnbAleaArgile;
  /** Aléa sous le point seul, pour dire à l'usager quand sa parcelle l'a relevé. */
  aleaAuPoint: BdnbAleaArgile;
  /** Seul « point_cadastre_indisponible » est provisoire : un nouvel essai peut relever l'aléa. */
  origine: OrigineAlea;
  /** Contour de la parcelle lue, pour le dessiner sur la carte ; null quand l'aléa vient du point seul. */
  contourParcelle: GeometrieParcelle | null;
}

export type AleaAffiche = Pick<ReleveAlea, "alea" | "aleaAuPoint" | "contourParcelle">;

const RANG: Record<NonNullable<BdnbAleaArgile>, number> = { faible: 1, moyen: 2, fort: 3 };

function lePlusFort(a: BdnbAleaArgile, b: BdnbAleaArgile): BdnbAleaArgile {
  return (a ? RANG[a] : 0) >= (b ? RANG[b] : 0) ? a : b;
}

// Le cadastre n'est qu'un plus : sans lui (panne, délai, parcelle inconnue), l'aléa du point fait foi.
async function aleaDeLaParcelle(lat: number, lon: number): Promise<Omit<ReleveAlea, "aleaAuPoint">> {
  try {
    const parcelle = await fetchParcelleAuPoint(lon, lat);
    if (!parcelle) return { alea: null, origine: "point_sans_parcelle", contourParcelle: null };
    const alea = await rgaZonesRepository.findAleaByParcelle(parcelle.geometrie);
    return { alea, origine: "parcelle", contourParcelle: parcelle.geometrie };
  } catch (error) {
    console.warn("[rga-alea] Aléa à la parcelle indisponible, repli sur le point :", messageDe(error));
    return { alea: null, origine: "point_cadastre_indisponible", contourParcelle: null };
  }
}

function messageDe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Aléa RGA d'un logement : zone la plus contraignante de la parcelle qui contient le point (ADR-0057).
 * Lève si PostGIS ne répond pas : un aléa inconnu ne doit pas se lire « hors zone ».
 */
export async function releverAlea(lat: number, lon: number): Promise<ReleveAlea> {
  const aleaAuPoint = await rgaZonesRepository.findAleaByCoordinates(lon, lat);
  const parcelle = await aleaDeLaParcelle(lat, lon);
  // Le maximum des deux : la parcelle ne peut que relever l'aléa du point, jamais l'abaisser.
  return { ...parcelle, alea: lePlusFort(aleaAuPoint, parcelle.alea), aleaAuPoint };
}

/** Comme `releverAlea`, mais rend un aléa nul hors de France métropolitaine ou si PostGIS échoue. */
export async function getAleaByCoordinates(lat: number, lon: number): Promise<AleaAffiche> {
  const horsZone: AleaAffiche = { alea: null, aleaAuPoint: null, contourParcelle: null };

  if (
    lon < FRANCE_BOUNDS.minLon ||
    lon > FRANCE_BOUNDS.maxLon ||
    lat < FRANCE_BOUNDS.minLat ||
    lat > FRANCE_BOUNDS.maxLat
  ) {
    return horsZone;
  }

  try {
    const { alea, aleaAuPoint, contourParcelle } = await releverAlea(lat, lon);
    return { alea, aleaAuPoint, contourParcelle };
  } catch (error) {
    console.error("[rga-alea] Erreur lors de la requete spatiale PostGIS:", messageDe(error));
    return horsZone;
  }
}
