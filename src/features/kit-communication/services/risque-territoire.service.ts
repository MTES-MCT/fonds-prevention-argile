import { getAllCommunes, getDepartementByCode, getEpciBySiren } from "@/features/seo";
import {
  getCatnatForCommuneAction,
  getTotalCatnatForDepartementAction,
  getTotalCatnatForEpciAction,
} from "@/features/seo/catnat/actions";

import type { RisqueTerritoire } from "../domain/risque-territoire";
import type { TerritoireKit } from "../domain/territoire";

/** Carte et sécheresses classées d'un territoire ; null quand le site n'a pas ses données (commune hors des pages habitants). */
export async function trouverRisqueTerritoire({ type, code }: TerritoireKit): Promise<RisqueTerritoire | null> {
  if (type === "departement") {
    const centre = getDepartementByCode(code)?.centre;
    if (!centre) return null;
    return { centre, echelle: type, total: await getTotalCatnatForDepartementAction(code), historique: [] };
  }
  if (type === "epci") {
    const centre = getEpciBySiren(code)?.centre;
    if (!centre) return null;
    return { centre, echelle: type, total: await getTotalCatnatForEpciAction(code), historique: [] };
  }

  const centre = getAllCommunes().find(({ codeInsee }) => codeInsee === code)?.centre;
  if (!centre) return null;

  const historique = await getCatnatForCommuneAction(code);
  const total = historique.filter(({ decision }) => decision === "reconnue").length;
  return { centre, echelle: type, total, historique };
}
