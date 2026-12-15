import { extractCoordinates, searchAddress } from "@/shared/adapters/ban";
import { releverAlea } from "@/shared/services/rga";
import {
  lienGoogleMaps,
  pointFiable,
  zoneAleaDn,
  type AdresseMaisonDeclaree,
  type PointGps,
  type ZoneAleaDn,
} from "../domain/adresse-maison";

export interface LocalisationMaison {
  /** Point BAN retenu, null si l'adresse n'a pas pu être géocodée de façon sûre. */
  point: PointGps | null;
  /** Null sans point fiable ou si la recherche a échoué : jamais « Hors zone » par défaut. */
  zoneAlea: ZoneAleaDn | null;
  lienCarte: string | null;
  /** La parcelle a relevé la zone au-dessus de celle du point (ADR-0057). */
  zoneReleveeParParcelle: boolean;
  /** Zone non établie, cadastre ou PostGIS indisponible : à retenter, contrairement à une adresse non géocodée. */
  zoneEnAttente: boolean;
}

type ZoneMaison = Pick<LocalisationMaison, "zoneAlea" | "zoneReleveeParParcelle" | "zoneEnAttente">;

const SANS_ZONE: ZoneMaison = { zoneAlea: null, zoneReleveeParParcelle: false, zoneEnAttente: false };
const ZONE_EN_ATTENTE: ZoneMaison = { ...SANS_ZONE, zoneEnAttente: true };

async function geocoder(adresse: AdresseMaisonDeclaree): Promise<PointGps | null> {
  if (!adresse.texte?.trim()) return null;
  try {
    const [feature] = await searchAddress(adresse.texte, { limit: 1, citycode: adresse.communeCode ?? undefined });
    if (!feature) return null;
    const { type, score, citycode } = feature.properties;
    return pointFiable({ type, score, citycode, point: extractCoordinates(feature) }, adresse.communeCode);
  } catch (error) {
    // BAN indisponible : le lien retombe sur une recherche en texte, la zone n'est pas écrite.
    console.warn(
      "Géocodage BAN de l'adresse de la maison impossible :",
      error instanceof Error ? error.message : error
    );
    return null;
  }
}

// Même règle que le simulateur : la zone la plus contraignante de la parcelle (ADR-0057).
async function zoneDuPoint(point: PointGps): Promise<ZoneMaison> {
  try {
    const releve = await releverAlea(point.lat, point.lon);
    // Lue au point faute de cadastre, la zone pourrait encore monter, sauf si elle est déjà forte.
    if (releve.origine === "point_cadastre_indisponible" && releve.alea !== "fort") return ZONE_EN_ATTENTE;
    return {
      zoneAlea: zoneAleaDn(releve.alea),
      zoneReleveeParParcelle: releve.alea !== releve.aleaAuPoint,
      zoneEnAttente: false,
    };
  } catch (error) {
    console.warn("Recherche de la zone d'aléa impossible :", error instanceof Error ? error.message : error);
    return ZONE_EN_ATTENTE;
  }
}

/** Situe la maison déclarée dans DN : point BAN, zone d'aléa RGA 2026 et lien Google Maps. */
export async function localiserMaison(adresse: AdresseMaisonDeclaree): Promise<LocalisationMaison> {
  const point = await geocoder(adresse);
  return {
    point,
    ...(point ? await zoneDuPoint(point) : SANS_ZONE),
    lienCarte: lienGoogleMaps(point, adresse),
  };
}
