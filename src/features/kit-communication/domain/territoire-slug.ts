import { normaliser } from "./index-territoires";
import type { TerritoireKit } from "./territoire";

export interface ReferenceTerritoire {
  type: TerritoireKit["type"];
  code: string;
}

/** « chateauroux-36044 », « indre-36 », « ca-chateauroux-metropole-243600327 » : le code fait foi, le nom est là pour la lecture. */
export function slugTerritoire(territoire: Pick<TerritoireKit, "nom" | "code">): string {
  return `${normaliser(territoire.nom).replace(/ /g, "-")}-${territoire.code.toLowerCase()}`;
}

/** Lit le code en fin de slug : neuf chiffres pour une intercommunalité, cinq caractères pour une commune, deux ou trois pour un département. */
export function lireSlugTerritoire(slug: string): ReferenceTerritoire | null {
  const code = slug.slice(slug.lastIndexOf("-") + 1).toUpperCase();

  if (/^\d{9}$/.test(code)) return { type: "epci", code };
  if (/^(\d{2}|2[AB])\d{3}$/.test(code)) return { type: "commune", code };
  if (/^(\d{2,3}|2[AB])$/.test(code)) return { type: "departement", code };
  return null;
}
