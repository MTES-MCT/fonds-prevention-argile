import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { getAllDepartements } from "@/features/seo";

import { departementParCode } from "../domain/departements-kit";
import { etatDuKit, type EtatKit } from "../domain/etat-kit";
import { INDEX_TERRITOIRES_URL, codeDepartementCommune, type IndexTerritoiresBrut } from "../domain/index-territoires";
import type { TerritoireKit } from "../domain/territoire";
import { lireSlugTerritoire, slugTerritoire } from "../domain/territoire-slug";

interface Referentiel {
  communes: Map<string, TerritoireKit>;
  epcis: Map<string, TerritoireKit>;
}

let referentiel: Referentiel | null = null;

/** Lit une fois le référentiel publié, le même que charge la recherche dans le navigateur. */
function chargerReferentiel(): Referentiel {
  if (referentiel) return referentiel;

  const brut: IndexTerritoiresBrut = JSON.parse(
    readFileSync(resolve(process.cwd(), "public", INDEX_TERRITOIRES_URL.slice(1)), "utf8")
  );
  referentiel = {
    communes: new Map(
      brut.communes.map(([nom, code, codesPostaux]) => [
        code,
        {
          type: "commune",
          nom,
          code,
          codesPostaux: codesPostaux ? codesPostaux.split(" ") : undefined,
          codesDepartement: [codeDepartementCommune(code)],
        },
      ])
    ),
    epcis: new Map(
      brut.epcis.map(([nom, code, codesDepartement]) => [
        code,
        { type: "epci", nom, code, codesDepartement: codesDepartement ? codesDepartement.split(" ") : [] },
      ])
    ),
  };
  return referentiel;
}

export interface KitTerritoire {
  territoire: TerritoireKit;
  etat: EtatKit;
  /** Slug de référence : un slug au nom fantaisiste mais au code juste y est ramené. */
  slug: string;
}

/** Territoire désigné par un slug, parmi toutes les communes, intercommunalités et départements de France. */
export function trouverKitTerritoire(slug: string): KitTerritoire | null {
  const reference = lireSlugTerritoire(slug);
  if (!reference) return null;

  const territoire =
    reference.type === "departement"
      ? departementParCode(reference.code)
      : chargerReferentiel()[reference.type === "commune" ? "communes" : "epcis"].get(reference.code);
  if (!territoire) return null;

  const codesPilotes = getAllDepartements().map((departement) => departement.code);
  return { territoire, etat: etatDuKit(territoire, codesPilotes), slug: slugTerritoire(territoire) };
}
