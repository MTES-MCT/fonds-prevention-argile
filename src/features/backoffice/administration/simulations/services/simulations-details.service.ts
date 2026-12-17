import type {
  LigneAnneeConstruction,
  LigneCroisementAdresse,
  LigneRepartition,
} from "@/shared/database/repositories/simulations-eligibilite.repository";
import { getDepartementName, toOfficialCodeDepartement } from "@/shared/constants/departements.constants";
import { isDepartementEligible } from "@/shared/constants/rga.constants";
import { EligibilityReason } from "@/features/simulateur/domain/value-objects/eligibility-reason.enum";
import {
  ANCIENNETE_MINIMALE_CONSTRUCTION,
  NIVEAUX_MAXIMUM,
} from "@/features/simulateur/domain/value-objects/simulation-constants";
import { estCodeDepartementConnu } from "@/features/backoffice/administration/acquisition/domain/simulations-departement";
import { LIBELLES_PERSONNES, LIBELLES_ZONES } from "../domain/libelles-simulations";
import type { CumulsAdresse, DetailMotif, LigneDetail } from "../domain/simulations-stats.types";

/** Raisons décidées par les réponses connues dès l'adresse : type de logement, département, zone. */
export const RAISONS_ADRESSE: string[] = [
  EligibilityReason.APPARTEMENT,
  EligibilityReason.DEPARTEMENT_NON_ELIGIBLE,
  EligibilityReason.ZONE_NON_FORTE,
];

const ZONE_FORTE = "fort";
const NON_RELEVE = "non_releve";
/** Au-delà, les départements sont regroupés : la liste complète est dans le tableau par département. */
const DEPARTEMENTS_DETAILLES = 8;

interface Entree {
  cle: string;
  label: string;
  nombre: number;
  precision?: string;
}

const nombreFr = (n: number) => n.toLocaleString("fr-FR");

/** Garde les lignes non nulles et rapporte chacune à leur somme. */
function repartir(entrees: Entree[]): LigneDetail[] {
  const total = entrees.reduce((somme, e) => somme + e.nombre, 0);
  return entrees.filter((e) => e.nombre > 0).map((e) => ({ ...e, pourcentage: Math.round((e.nombre / total) * 100) }));
}

function detail(titre: string, entrees: Entree[]): DetailMotif[] {
  const lignes = repartir(entrees);
  return lignes.length > 0 ? [{ titre, lignes }] : [];
}

/** Compte par classe, dans l'ordre des classes données ; le reste va à « non relevé ». */
function parClasse(
  titre: string,
  classes: Record<string, string>,
  valeurs: { cle: string | null; nombre: number }[]
): DetailMotif[] {
  const comptes = new Map<string, number>();
  for (const { cle, nombre } of valeurs) {
    const classe = cle !== null && cle in classes ? cle : NON_RELEVE;
    comptes.set(classe, (comptes.get(classe) ?? 0) + nombre);
  }
  return detail(
    titre,
    [...Object.entries(classes), [NON_RELEVE, "Non relevé"] as [string, string]].map(([cle, label]) => ({
      cle,
      label,
      nombre: comptes.get(cle) ?? 0,
    }))
  );
}

function detailZones(lignes: LigneCroisementAdresse[]): DetailMotif[] {
  return parClasse(
    "Zone d'aléa de l'adresse",
    LIBELLES_ZONES,
    lignes.map((l) => ({ cle: l.zoneExposition, nombre: l.nombre }))
  );
}

function detailDepartements(lignes: LigneCroisementAdresse[]): DetailMotif[] {
  const parCode = new Map<string, { nombre: number; enAleaFort: number }>();
  for (const { codeDepartement, zoneExposition, nombre } of lignes) {
    const code =
      codeDepartement && estCodeDepartementConnu(codeDepartement)
        ? toOfficialCodeDepartement(codeDepartement)
        : NON_RELEVE;
    const cumul = parCode.get(code) ?? { nombre: 0, enAleaFort: 0 };
    cumul.nombre += nombre;
    if (zoneExposition === ZONE_FORTE) cumul.enAleaFort += nombre;
    parCode.set(code, cumul);
  }

  const tries = [...parCode]
    .filter(([code]) => code !== NON_RELEVE)
    .sort((a, b) => b[1].nombre - a[1].nombre || a[0].localeCompare(b[0]));
  const autres = [...tries.slice(DEPARTEMENTS_DETAILLES), ...[...parCode].filter(([code]) => code === NON_RELEVE)];
  const precision = (enAleaFort: number) => (enAleaFort > 0 ? `dont ${nombreFr(enAleaFort)} en aléa fort` : undefined);

  const entrees: Entree[] = tries.slice(0, DEPARTEMENTS_DETAILLES).map(([code, cumul]) => ({
    cle: code,
    label: `${getDepartementName(code)} (${code})`,
    nombre: cumul.nombre,
    precision: precision(cumul.enAleaFort),
  }));
  if (autres.length > 0) {
    entrees.push({
      cle: "autres",
      label: `Autres départements (${autres.length})`,
      nombre: autres.reduce((somme, [, cumul]) => somme + cumul.nombre, 0),
      precision: precision(autres.reduce((somme, [, cumul]) => somme + cumul.enAleaFort, 0)),
    });
  }
  return detail("Départements les plus fréquents", entrees);
}

function classeAge(ligne: LigneAnneeConstruction): string | null {
  if (ligne.anneeConstruction === null) return null;
  const age = ligne.anneeSimulation - ligne.anneeConstruction;
  if (age < 5) return "moins_de_5";
  if (age < 10) return "5_a_9";
  return age < ANCIENNETE_MINIMALE_CONSTRUCTION ? "10_et_plus" : null;
}

function classeNiveaux(niveaux: LigneRepartition["valeur"]): string | null {
  if (typeof niveaux !== "number" || niveaux <= NIVEAUX_MAXIMUM) return null;
  return niveaux === NIVEAUX_MAXIMUM + 1 ? "juste_au_dessus" : "au_dela";
}

export interface SourcesDetails {
  /** Simulations éliminées par une raison de `RAISONS_ADRESSE`. */
  croisementAdresse: LigneCroisementAdresse[];
  /** Années des simulations éliminées pour maison trop récente. */
  annees: LigneAnneeConstruction[];
  /** Niveaux des simulations éliminées pour trop de niveaux. */
  niveaux: LigneRepartition[];
  /** Taille du foyer des simulations éliminées par les revenus. */
  personnes: LigneRepartition[];
}

/** Détail de chaque motif qui en a un, par raison. Les motifs à réponse oui ou non n'en ont pas. */
export function calculerDetailsMotifs(sources: SourcesDetails): Record<string, DetailMotif[]> {
  const de = (raison: string) => sources.croisementAdresse.filter((l) => l.raison === raison);
  const horsDepartement = de(EligibilityReason.DEPARTEMENT_NON_ELIGIBLE);

  return {
    [EligibilityReason.ZONE_NON_FORTE]: detailZones(de(EligibilityReason.ZONE_NON_FORTE)),
    [EligibilityReason.DEPARTEMENT_NON_ELIGIBLE]: [
      ...detailZones(horsDepartement),
      ...detailDepartements(horsDepartement),
    ],
    [EligibilityReason.CONSTRUCTION_RECENTE]: parClasse(
      "Âge de la maison le jour de la simulation",
      {
        moins_de_5: "Moins de 5 ans",
        "5_a_9": "5 à 9 ans",
        "10_et_plus": `10 à ${ANCIENNETE_MINIMALE_CONSTRUCTION - 1} ans`,
      },
      sources.annees.map((l) => ({ cle: classeAge(l), nombre: l.nombre }))
    ),
    [EligibilityReason.TROP_DE_NIVEAUX]: parClasse(
      "Nombre de niveaux",
      {
        juste_au_dessus: `${NIVEAUX_MAXIMUM + 1} niveaux`,
        au_dela: `${NIVEAUX_MAXIMUM + 2} niveaux et plus`,
      },
      sources.niveaux.map((l) => ({ cle: classeNiveaux(l.valeur), nombre: l.nombre }))
    ),
    [EligibilityReason.REVENUS_TROP_ELEVES]: parClasse(
      "Personnes dans le foyer",
      LIBELLES_PERSONNES,
      sources.personnes.map((l) => ({ cle: l.valeur === null ? null : String(l.valeur), nombre: l.nombre }))
    ),
  };
}

/** Combinaisons de critères en échec, d'un seul aux trois. */
const COMBINAISONS: [cle: string, label: string][] = [
  ["zone", "Zone d'aléa seule"],
  ["departement", "Département seul"],
  ["appartement", "Appartement seul"],
  ["departement+zone", "Département et zone d'aléa"],
  ["appartement+zone", "Appartement et zone d'aléa"],
  ["appartement+departement", "Appartement et département"],
  ["appartement+departement+zone", "Appartement, département et zone d'aléa"],
];
const CRITERES_SEULS = COMBINAISONS.slice(0, 3).map(([cle]) => cle);

// La raison enregistrée fait foi pour son critère et pour ceux d'avant ; les suivants se relisent dans les colonnes.
function criteresEnEchec(ligne: LigneCroisementAdresse): string | null {
  const { raison, codeDepartement, zoneExposition } = ligne;
  const appartement = raison === EligibilityReason.APPARTEMENT;

  let departement = raison === EligibilityReason.DEPARTEMENT_NON_ELIGIBLE;
  if (appartement) {
    if (!codeDepartement || !estCodeDepartementConnu(codeDepartement)) return null;
    departement = !isDepartementEligible(toOfficialCodeDepartement(codeDepartement));
  }

  let zone = true;
  if (raison !== EligibilityReason.ZONE_NON_FORTE) {
    if (zoneExposition === null) return null;
    zone = zoneExposition !== ZONE_FORTE;
  }

  return [appartement && "appartement", departement && "departement", zone && "zone"].filter(Boolean).join("+");
}

export function calculerCumulsAdresse(lignes: LigneCroisementAdresse[]): CumulsAdresse {
  const comptes = new Map<string, number>();
  let indetermines = 0;
  for (const ligne of lignes) {
    const cle = criteresEnEchec(ligne);
    if (cle === null) indetermines += ligne.nombre;
    else comptes.set(cle, (comptes.get(cle) ?? 0) + ligne.nombre);
  }

  const repartition = repartir(COMBINAISONS.map(([cle, label]) => ({ cle, label, nombre: comptes.get(cle) ?? 0 })));
  return {
    total: repartition.reduce((somme, l) => somme + l.nombre, 0),
    unSeulCritere: repartition.filter((l) => CRITERES_SEULS.includes(l.cle)).reduce((somme, l) => somme + l.nombre, 0),
    lignes: repartition,
    indetermines,
  };
}
