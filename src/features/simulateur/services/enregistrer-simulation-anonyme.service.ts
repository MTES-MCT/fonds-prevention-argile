import { simulationsEligibiliteRepo } from "@/shared/database/repositories";
import type { PartialRGASimulationData } from "@/shared/domain/types";
import { estDepartementIDF } from "@/features/parcours/dossiers-ds/domain/tranche-revenu/tranche-revenu";
import { EligibilityService } from "../domain/services/eligibility.service";
import { REGIONS_IDF, calculerTrancheRevenu } from "../domain/types/rga-revenus.types";
import type { SimulationAnonymePayload } from "../domain/value-objects/simulation-anonyme-payload";

/** Hors de toute zone argileuse : valeur à part, `NULL` voulant dire « question non posée ». */
export const ZONE_HORS_ALEA = "aucune";

/** Au-delà, les foyers sont trop rares pour ne pas être reconnus. */
export const PERSONNES_MAX_ENREGISTREES = 6;

// Région hors Île-de-France : seule l'appartenance à l'Île-de-France change le barème.
const REGION_HORS_IDF = "00";

/** Reconstruit les réponses que lisent les règles d'éligibilité, région déduite du département. */
export function versReponses(payload: SimulationAnonymePayload): PartialRGASimulationData {
  const { codeDepartement } = payload;
  const codeRegion =
    codeDepartement === undefined ? undefined : estDepartementIDF(codeDepartement) ? REGIONS_IDF[0] : REGION_HORS_IDF;

  return {
    logement: {
      type: payload.typeLogement,
      code_departement: codeDepartement,
      code_region: codeRegion,
      zone_dexposition: payload.zoneExposition,
      annee_de_construction: payload.anneeConstruction === undefined ? undefined : String(payload.anneeConstruction),
      niveaux: payload.niveaux,
      mitoyen: payload.mitoyen,
      proprietaire_occupant: payload.proprietaireOccupant,
    },
    rga: {
      sinistres: payload.etatMaison,
      indemnise_indemnise_rga: payload.indemnise,
      indemnise_avant_juillet_2025: payload.indemniseAvantJuillet2025,
      indemnise_avant_juillet_2015: payload.indemniseAvantJuillet2015,
      indemnise_montant_indemnite: payload.indemniseMontant,
      demande_catnat_en_cours: payload.demandeCatnatEnCours,
      assure: payload.assure,
    },
    menage: { personnes: payload.personnes, revenu_rga: payload.revenu },
  };
}

function trancheRevenu(payload: SimulationAnonymePayload): string | null {
  const { revenu, personnes, codeDepartement } = payload;
  if (revenu === undefined || personnes === undefined || codeDepartement === undefined) return null;
  return calculerTrancheRevenu(revenu, personnes, estDepartementIDF(codeDepartement));
}

// Un code INSEE commence par celui de son département : une commune d'un autre département n'est pas gardée.
function communeDuDepartement(
  payload: SimulationAnonymePayload
): { codeCommune: string; nomCommune: string | null } | null {
  const { codeCommune, codeDepartement, nomCommune } = payload;
  if (!codeCommune || !codeDepartement || !codeCommune.startsWith(codeDepartement)) return null;
  return { codeCommune, nomCommune: nomCommune ?? null };
}

/**
 * Écrit la ligne sans identité d'une simulation arrivée à son résultat. Le verdict est recalculé ici :
 * celui du navigateur n'est jamais cru. Renvoie `false` si les réponses ne mènent à aucun résultat.
 */
export async function enregistrerSimulationAnonyme(
  payload: SimulationAnonymePayload,
  contexte: { connecte: boolean }
): Promise<boolean> {
  const { result } = EligibilityService.evaluate(versReponses(payload));
  if (!result) return false;

  const commune = communeDuDepartement(payload);

  await simulationsEligibiliteRepo.create({
    codeDepartement: payload.codeDepartement ?? null,
    codeCommune: commune?.codeCommune ?? null,
    nomCommune: commune?.nomCommune ?? null,
    partenaire: payload.partenaire ?? null,
    connecte: contexte.connecte,
    eligible: result.eligible,
    raison: result.reason ?? null,
    etapeSortie: result.determinedAtStep,
    typeLogement: payload.typeLogement ?? null,
    zoneExposition: payload.zoneExposition === undefined ? null : (payload.zoneExposition ?? ZONE_HORS_ALEA),
    anneeConstruction: payload.anneeConstruction ?? null,
    niveaux: payload.niveaux ?? null,
    etatMaison: payload.etatMaison ?? null,
    mitoyen: payload.mitoyen ?? null,
    indemnise: payload.indemnise ?? null,
    demandeCatnatEnCours: payload.demandeCatnatEnCours ?? null,
    assure: payload.assure ?? null,
    proprietaireOccupant: payload.proprietaireOccupant ?? null,
    trancheRevenu: trancheRevenu(payload),
    personnes: payload.personnes === undefined ? null : Math.min(payload.personnes, PERSONNES_MAX_ENREGISTREES),
  });
  return true;
}
