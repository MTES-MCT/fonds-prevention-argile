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
    return { centre, echelle: type, total: await getTotalCatnatForDepartementAction(code), secheresses: [] };
  }
  if (type === "epci") {
    const centre = getEpciBySiren(code)?.centre;
    if (!centre) return null;
    return { centre, echelle: type, total: await getTotalCatnatForEpciAction(code), secheresses: [] };
  }

  const centre = getAllCommunes().find(({ codeInsee }) => codeInsee === code)?.centre;
  if (!centre) return null;

  const secheresses = (await getCatnatForCommuneAction(code))
    .filter(({ decision }) => decision === "reconnue")
    .map(({ codeNor, dateDebut, datePublicationJo }) => ({ codeNor, dateDebut, datePublicationJo }));
  return { centre, echelle: type, total: secheresses.length, secheresses };
}
