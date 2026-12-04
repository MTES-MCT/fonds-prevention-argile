import { getAllCommunes, getDepartementByCode, getEpciBySiren } from "@/features/seo";

import type { TerritoireKit } from "../domain/territoire";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || "https://fonds-prevention-argile.beta.gouv.fr";

function cheminPageHabitants({ type, code }: TerritoireKit): string | null {
  if (type === "departement") {
    const departement = getDepartementByCode(code);
    return departement ? `/rga/departement/${departement.slug}` : null;
  }
  if (type === "epci") {
    const epci = getEpciBySiren(code);
    return epci ? `/rga/epci/${epci.slug}` : null;
  }
  const commune = getAllCommunes().find(({ codeInsee }) => codeInsee === code);
  return commune ? `/rga/commune/${commune.slug}` : null;
}

/** Adresse de la page d'information des habitants du territoire ; null quand le site n'en publie pas. */
export function trouverPageHabitants(territoire: TerritoireKit): string | null {
  const chemin = cheminPageHabitants(territoire);
  return chemin ? `${BASE_URL}${chemin}` : null;
}
