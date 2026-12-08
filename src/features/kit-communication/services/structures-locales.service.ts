import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { departementsDuConseiller } from "@/app/(main)/trouver-mon-conseiller-local/components/regroupement-conseillers";
import type { AllersVers } from "@/features/seo/allers-vers";
import {
  getAllAllersVersWithRelations,
  getAllersVersByEpciWithFallback,
} from "@/features/seo/allers-vers/services/allers-vers-query.service";
import { getEpciBySiren } from "@/features/seo/services/territoires.service";
import { isDepartementEligible } from "@/shared/constants/rga.constants";

import { logoDeLaStructure } from "../domain/affiches";
import { COMMUNES_EPCI_URL } from "../domain/index-territoires";
import type { StructureLocale } from "../domain/structure-locale";
import type { TerritoireKit } from "../domain/territoire";

let communesEpci: Record<string, string> | null = null;

function epciDeLaCommune(codeCommune: string): string | undefined {
  communesEpci ??= JSON.parse(
    readFileSync(resolve(process.cwd(), "public", COMMUNES_EPCI_URL.slice(1)), "utf8")
  ) as Record<string, string>;
  return communesEpci[codeCommune];
}

function versStructure(allerVers: AllersVers): StructureLocale {
  return {
    nom: allerVers.nom,
    email: allerVers.emails[0] ?? null,
    telephone: allerVers.telephone || null,
    adresse: allerVers.adresse || null,
    horaires: allerVers.horaires?.trim() || null,
    zone: allerVers.libelleZone?.trim() || null,
    logo: logoDeLaStructure(allerVers.nom),
  };
}

function sansDoublon(allersVers: AllersVers[]): AllersVers[] {
  return [...new Map(allersVers.map((allerVers) => [allerVers.id, allerVers])).values()];
}

/** Tous les Aller-vers d'un département : ceux qui le déclarent, et ceux qui n'en déclarent que des intercommunalités. */
async function duDepartement(codeDepartement: string): Promise<AllersVers[]> {
  const tous = await getAllAllersVersWithRelations();
  return tous.filter((allerVers) =>
    departementsDuConseiller(
      allerVers.departements.map((departement) => departement.codeDepartement),
      allerVers.epci.map((epci) => epci.codeEpci),
      (codeEpci) => getEpciBySiren(codeEpci)?.codesDepartements ?? []
    ).includes(codeDepartement)
  );
}

async function chercher(territoire: TerritoireKit): Promise<AllersVers[]> {
  const departements = territoire.codesDepartement.filter(isDepartementEligible);

  if (territoire.type === "departement") {
    return duDepartement(territoire.code);
  }
  // Même règle que pour un demandeur : l'Aller-vers de l'intercommunalité, à défaut ceux du département.
  const codeEpci = territoire.type === "epci" ? territoire.code : epciDeLaCommune(territoire.code);
  const parDepartement = await Promise.all(
    departements.map((codeDepartement) => getAllersVersByEpciWithFallback(codeDepartement, codeEpci))
  );
  return sansDoublon(parDepartement.flat());
}

/** À plusieurs sur un territoire, note celles qui se sont réparti leur département par intercommunalités. */
async function versStructures(allersVers: AllersVers[]): Promise<StructureLocale[]> {
  if (allersVers.length < 2) return allersVers.map(versStructure);

  const tous = await getAllAllersVersWithRelations();
  const sectorises = new Set(tous.filter((allerVers) => allerVers.epci.length > 0).map((allerVers) => allerVers.id));
  return allersVers.map((allerVers) => ({ ...versStructure(allerVers), sectorisee: sectorises.has(allerVers.id) }));
}

/** Structures locales à présenter sur le kit d'un territoire éligible ; aucune si la base ne répond pas. */
export async function trouverStructuresLocales(territoire: TerritoireKit): Promise<StructureLocale[]> {
  try {
    const allersVers = await chercher(territoire);
    return (await versStructures(allersVers)).sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  } catch (erreur) {
    // Le kit reste utilisable sans structure : ses champs restent à compléter.
    console.error(`[kit] structures locales indisponibles pour ${territoire.type} ${territoire.code}`, erreur);
    return [];
  }
}
