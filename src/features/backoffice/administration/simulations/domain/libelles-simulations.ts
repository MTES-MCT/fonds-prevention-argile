import { EligibilityReason } from "@/features/simulateur/domain/value-objects/eligibility-reason.enum";
import { SimulateurStep } from "@/features/simulateur/domain/value-objects/simulateur-step.enum";
import type { ColonneRepartition } from "@/shared/database/repositories/simulations-eligibilite.repository";

/** Libellés courts des raisons, dans l'ordre où le simulateur pose ses questions. */
export const LIBELLES_RAISONS: Record<EligibilityReason, string> = {
  [EligibilityReason.APPARTEMENT]: "Appartement",
  [EligibilityReason.DEPARTEMENT_NON_ELIGIBLE]: "Département hors expérimentation",
  [EligibilityReason.ZONE_NON_FORTE]: "Hors zone d'aléa fort",
  [EligibilityReason.CONSTRUCTION_RECENTE]: "Maison de moins de 15 ans",
  [EligibilityReason.TROP_DE_NIVEAUX]: "Trop de niveaux",
  [EligibilityReason.MAISON_TROP_ENDOMMAGEE]: "Maison trop endommagée",
  [EligibilityReason.MAISON_MITOYENNE]: "Maison mitoyenne",
  [EligibilityReason.DEJA_INDEMNISE]: "Sinistre déjà indemnisé",
  [EligibilityReason.DEMANDE_CATNAT_EN_COURS]: "Demande catastrophe naturelle en cours",
  [EligibilityReason.NON_ASSURE]: "Maison non assurée",
  [EligibilityReason.NON_PROPRIETAIRE_OCCUPANT]: "Pas propriétaire occupant",
  [EligibilityReason.REVENUS_TROP_ELEVES]: "Revenus au-dessus des plafonds",
};

/** Étapes où une simulation peut s'arrêter, dans l'ordre de passage. */
export const LIBELLES_ETAPES_SORTIE: Partial<Record<SimulateurStep, string>> = {
  [SimulateurStep.TYPE_LOGEMENT]: "Type de logement",
  [SimulateurStep.ADRESSE]: "Adresse (département, zone d'aléa)",
  [SimulateurStep.CARACTERISTIQUES]: "Année de construction et niveaux",
  [SimulateurStep.ETAT_MAISON]: "État de la maison",
  [SimulateurStep.MITOYENNETE]: "Mitoyenneté",
  [SimulateurStep.INDEMNISATION]: "Indemnisation passée",
  [SimulateurStep.CATASTROPHES_NATURELLES]: "Catastrophe naturelle",
  [SimulateurStep.ASSURANCE]: "Assurance",
  [SimulateurStep.PROPRIETAIRE]: "Propriétaire occupant",
  [SimulateurStep.REVENUS]: "Revenus",
};

const OUI_NON = { true: "Oui", false: "Non" };

/** Zone d'aléa telle qu'elle est enregistrée, de la plus forte à l'absence d'argile. */
export const LIBELLES_ZONES: Record<string, string> = {
  fort: "Aléa fort",
  moyen: "Aléa moyen",
  faible: "Aléa faible",
  aucune: "Hors zone argileuse",
};

export const LIBELLES_PERSONNES: Record<string, string> = {
  "1": "1 personne",
  "2": "2 personnes",
  "3": "3 personnes",
  "4": "4 personnes",
  "5": "5 personnes",
  "6": "6 personnes et plus",
};

export interface QuestionSimulation {
  colonne: ColonneRepartition;
  label: string;
  /** Libellé de chaque valeur stockée, dans l'ordre d'affichage. */
  valeurs: Record<string, string>;
  /** Regroupe une valeur brute (année, nombre) avant de la compter. */
  regrouper?: (valeur: number) => string;
}

function periodeDeConstruction(annee: number): string {
  if (annee < 1948) return "avant_1948";
  if (annee < 1975) return "1948_1974";
  if (annee < 1990) return "1975_1989";
  return "1990_et_apres";
}

/** Questions du simulateur, dans l'ordre où elles sont posées. */
export const QUESTIONS_SIMULATION: QuestionSimulation[] = [
  { colonne: "typeLogement", label: "Type de logement", valeurs: { maison: "Maison", appartement: "Appartement" } },
  {
    colonne: "zoneExposition",
    label: "Zone d'aléa argile",
    valeurs: LIBELLES_ZONES,
  },
  {
    colonne: "anneeConstruction",
    label: "Période de construction",
    valeurs: {
      avant_1948: "Avant 1948",
      "1948_1974": "1948 à 1974",
      "1975_1989": "1975 à 1989",
      "1990_et_apres": "1990 et après",
    },
    regrouper: periodeDeConstruction,
  },
  {
    colonne: "niveaux",
    label: "Nombre de niveaux",
    valeurs: { "1": "1 niveau", "2": "2 niveaux", "3": "3 niveaux", "4_et_plus": "4 niveaux et plus" },
    regrouper: (niveaux) => (niveaux >= 4 ? "4_et_plus" : String(Math.max(niveaux, 1))),
  },
  {
    colonne: "etatMaison",
    label: "État de la maison",
    valeurs: {
      saine: "Saine",
      "très peu endommagée": "Très peu endommagée",
      endommagée: "Endommagée",
      "très endommagée": "Très endommagée",
    },
  },
  { colonne: "mitoyen", label: "Maison mitoyenne", valeurs: OUI_NON },
  { colonne: "indemnise", label: "Déjà indemnisée au titre du RGA", valeurs: OUI_NON },
  { colonne: "demandeCatnatEnCours", label: "Demande catastrophe naturelle en cours", valeurs: OUI_NON },
  { colonne: "assure", label: "Maison assurée", valeurs: OUI_NON },
  { colonne: "proprietaireOccupant", label: "Propriétaire occupant", valeurs: OUI_NON },
  {
    colonne: "trancheRevenu",
    label: "Tranche de revenus",
    valeurs: {
      "très modeste": "Très modeste",
      modeste: "Modeste",
      intermédiaire: "Intermédiaire",
      supérieure: "Supérieure (hors plafond)",
    },
  },
  {
    colonne: "personnes",
    label: "Personnes dans le foyer",
    valeurs: LIBELLES_PERSONNES,
  },
];
