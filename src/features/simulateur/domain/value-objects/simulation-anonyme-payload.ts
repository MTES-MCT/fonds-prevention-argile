import { z } from "zod";
import { ETATS_SINISTRE, TYPES_LOGEMENT, ZONES_EXPOSITION } from "@/shared/domain/value-objects/rga-simulation.enum";
import { PARTNERS, normalizePartnerSlug, type PartnerKey } from "@/shared/domain/partners/partners";
import { toOfficialCodeDepartement } from "@/shared/constants/departements.constants";
import type { PartialRGASimulationData } from "@/shared/domain/types";

/** Métropole (01-95, 2A/2B) et outre-mer (971-976, 984-988). */
const CODE_DEPARTEMENT_REGEX = /^(2[AB]|[0-9]{2,3})$/;

/** Code INSEE : cinq chiffres, ou 2A/2B suivi de trois chiffres. */
const CODE_COMMUNE_REGEX = /^(\d{5}|2[AB]\d{3})$/;
// Lettres, chiffres, espaces et ponctuation d'un nom de commune : aucun texte libre n'entre par ce champ.
const NOM_COMMUNE_REGEX = /^\p{L}[\p{L}\p{M}\d '’().-]{0,79}$/u;

const CLES_PARTENAIRES = Object.keys(PARTNERS) as [PartnerKey, ...PartnerKey[]];

// `strict` : une clé en trop (adresse, coordonnées, identifiant de bâtiment) fait refuser toute la charge (ADR-0059).
export const simulationAnonymePayloadSchema = z
  .object({
    codeDepartement: z.string().regex(CODE_DEPARTEMENT_REGEX).optional(),
    codeCommune: z.string().regex(CODE_COMMUNE_REGEX).optional(),
    nomCommune: z.string().regex(NOM_COMMUNE_REGEX).optional(),
    partenaire: z.enum(CLES_PARTENAIRES).optional(),
    typeLogement: z.enum(TYPES_LOGEMENT).optional(),
    // `null` : adresse hors de toute zone argileuse, à distinguer d'une question non posée.
    zoneExposition: z.enum(ZONES_EXPOSITION).nullable().optional(),
    anneeConstruction: z.number().int().min(1000).max(2100).optional(),
    niveaux: z.number().int().min(0).max(50).optional(),
    etatMaison: z.enum(ETATS_SINISTRE).optional(),
    mitoyen: z.boolean().optional(),
    indemnise: z.boolean().optional(),
    indemniseAvantJuillet2025: z.boolean().optional(),
    indemniseAvantJuillet2015: z.boolean().optional(),
    indemniseMontant: z.number().min(0).max(100_000_000).optional(),
    demandeCatnatEnCours: z.boolean().optional(),
    assure: z.boolean().optional(),
    proprietaireOccupant: z.boolean().optional(),
    personnes: z.number().int().min(1).max(30).optional(),
    // Sert au seul calcul de la tranche : jamais stocké, jamais journalisé.
    revenu: z.number().min(0).max(100_000_000).optional(),
  })
  .strict();

export type SimulationAnonymePayload = z.infer<typeof simulationAnonymePayloadSchema>;

function entierOuRien(valeur: unknown): number | undefined {
  const nombre = typeof valeur === "number" ? valeur : parseInt(String(valeur ?? ""), 10);
  return Number.isFinite(nombre) ? nombre : undefined;
}

// Un code stocké en nombre a perdu son zéro de tête (« 3023 ») ; une valeur hors format est écartée, pas refusée.
function codeCommuneOuRien(valeur: unknown): string | undefined {
  if (valeur === undefined || valeur === null || String(valeur) === "") return undefined;
  const code = String(valeur).padStart(5, "0");
  return CODE_COMMUNE_REGEX.test(code) ? code : undefined;
}

function nomCommuneOuRien(valeur: unknown): string | undefined {
  const nom = typeof valeur === "string" ? valeur.trim() : "";
  return NOM_COMMUNE_REGEX.test(nom) ? nom : undefined;
}

/** Réduit les réponses du simulateur à ce que le serveur a le droit de connaître. */
export function toSimulationAnonymePayload(
  answers: PartialRGASimulationData,
  partenaire: string | null
): SimulationAnonymePayload {
  const { logement, rga, menage } = answers;
  const codeDepartement = logement?.code_departement;

  return {
    codeDepartement:
      codeDepartement !== undefined && codeDepartement !== null && String(codeDepartement) !== ""
        ? toOfficialCodeDepartement(codeDepartement)
        : undefined,
    codeCommune: codeCommuneOuRien(logement?.commune),
    nomCommune: nomCommuneOuRien(logement?.commune_nom),
    partenaire: normalizePartnerSlug(partenaire) ?? undefined,
    typeLogement: logement?.type,
    zoneExposition: logement?.zone_dexposition,
    anneeConstruction: entierOuRien(logement?.annee_de_construction),
    niveaux: entierOuRien(logement?.niveaux),
    etatMaison: rga?.sinistres,
    mitoyen: logement?.mitoyen,
    indemnise: rga?.indemnise_indemnise_rga,
    indemniseAvantJuillet2025: rga?.indemnise_avant_juillet_2025,
    indemniseAvantJuillet2015: rga?.indemnise_avant_juillet_2015,
    indemniseMontant: rga?.indemnise_montant_indemnite,
    demandeCatnatEnCours: rga?.demande_catnat_en_cours,
    assure: rga?.assure,
    proprietaireOccupant: logement?.proprietaire_occupant,
    personnes: entierOuRien(menage?.personnes),
    revenu: typeof menage?.revenu_rga === "number" ? menage.revenu_rga : entierOuRien(menage?.revenu_rga),
  };
}
