import { getServerEnv } from "@/shared/config/env.config";
import type { DSStatus } from "@/shared/domain/value-objects/ds-status.enum";
import type {
  AnnotationDn,
  AnnotationsDnEntree,
  VerdictControleDn,
} from "@/shared/domain/value-objects/bilan-annotations-dn";
import type { Step } from "@/shared/domain/value-objects/step.enum";
import { graphqlClient } from "../adapters/graphql/client";
import type { ValeurAnnotationDn } from "../adapters/graphql/types";
import {
  controlerAvisImpot,
  doitControlerAvisImpot,
  statutAnnotationControle,
  texteAnnotationControle,
  type ResultatControleAvisImpot,
} from "../domain/avis-impot";
import { calculerTrancheDossier, valeurTauxSubvention, type TrancheDossier } from "../domain/tranche-revenu";
import { estInstructionAutomatiqueActive, idsAnnotationsInstruction } from "../domain/value-objects/ds-annotations";
import { lireAvisImpotDossier } from "./avis-impot.service";
import { localiserMaison, type LocalisationMaison } from "./adresse-maison.service";
import { enregistrerControleAvisImpot } from "./dossier-ds.service";

export type IssueAnnotationControle = "ecrite" | "inchangee" | "simulation" | "annotation_non_configuree";

export interface ControleAvisImpotDossier {
  numero: number;
  resultat: ResultatControleAvisImpot;
  tranche: TrancheDossier;
  /** Null quand ni le lien carte ni la zone d'aléa ne sont répertoriés pour la démarche. */
  localisation: LocalisationMaison | null;
  champsModifiesAt: string | null;
  /** Texte de l'annotation de l'avis : une phrase métier, avec les deux montants en cas d'écart. */
  texte: string;
  /** Valeur de chaque annotation répertoriée pour la démarche, écrite ou déjà à jour. */
  annotations: AnnotationInstruction[];
  /** Annotations effectivement envoyées à DN par cet appel. */
  annotationsEcrites: AnnotationDn[];
  /** Zone d'aléa répertoriée mais pas établie (cadastre ou PostGIS indisponible) : le contrôle est à refaire. */
  zoneAleaEnAttente: boolean;
  /** Zone d'aléa répertoriée et relevée par la parcelle au-dessus de celle du point (ADR-0057). */
  zoneAleaReleveeParParcelle: boolean;
  issue: IssueAnnotationControle;
}

export interface AnnotationInstruction {
  cle: AnnotationDn;
  nom:
    | "Contrôle avis d'imposition"
    | "Tranche de revenus"
    | "Taux de subvention"
    | "Lien vers google map"
    | "Vérification de la zone d'aléa";
  id: string;
  /** Valeur telle que DN la relit (`stringValue`). */
  valeur: string;
  value: ValeurAnnotationDn;
}

function annotationsInstruction(
  demarcheNumero: number | null,
  texteAvis: string,
  tranche: TrancheDossier,
  localisation: LocalisationMaison | null
): AnnotationInstruction[] {
  if (!demarcheNumero) return [];
  const ids = idsAnnotationsInstruction(demarcheNumero);
  const lienCarte = localisation?.lienCarte ?? null;
  const zoneAlea = localisation?.zoneAlea ?? null;
  const taux = valeurTauxSubvention(tranche);
  const candidates: Array<AnnotationInstruction | null> = [
    ids.avisImpot
      ? {
          cle: "avisImpot",
          nom: "Contrôle avis d'imposition",
          id: ids.avisImpot,
          valeur: texteAvis,
          value: { textarea: texteAvis },
        }
      : null,
    ids.typeMenage
      ? {
          cle: "typeMenage",
          nom: "Tranche de revenus",
          id: ids.typeMenage,
          valeur: tranche.typeMenage,
          value: { dropDownList: tranche.typeMenage },
        }
      : null,
    // Taux incalculable : rien à écrire, DN ne sait pas vider un nombre ; la tranche dit « Non calculable ».
    ids.tauxSubvention && taux !== null
      ? {
          cle: "tauxSubvention",
          nom: "Taux de subvention",
          id: ids.tauxSubvention,
          valeur: String(taux),
          value: { integerNumber: taux },
        }
      : null,
    ids.lienCarte && lienCarte
      ? {
          cle: "lienCarte",
          nom: "Lien vers google map",
          id: ids.lienCarte,
          valeur: lienCarte,
          value: { text: lienCarte },
        }
      : null,
    // Sans point sûr, aucune zone : la liste n'a pas d'option « inconnue », et « Hors zone » serait faux.
    ids.zoneAlea && zoneAlea
      ? {
          cle: "zoneAlea",
          nom: "Vérification de la zone d'aléa",
          id: ids.zoneAlea,
          valeur: zoneAlea,
          value: { dropDownList: zoneAlea },
        }
      : null,
  ];
  return candidates.filter((a): a is AnnotationInstruction => a !== null);
}

export interface OptionsControleAvisImpot {
  /** Faux : calcule le verdict sans rien écrire dans DN. */
  appliquer: boolean;
  maintenant?: Date;
}

export async function controlerEtAnnoterAvisImpot(
  numero: number,
  options: OptionsControleAvisImpot
): Promise<ControleAvisImpotDossier | null> {
  const donnees = await lireAvisImpotDossier(numero);
  if (!donnees) return null;

  const maintenant = options.maintenant ?? new Date();
  const resultat = controlerAvisImpot(donnees, { maintenant });
  // RFR déclaré, pas celui de l'avis : la DDT instruit sur le formulaire, l'écart est signalé à part.
  const tranche = calculerTrancheDossier({
    revenuFiscalReference: donnees.declaratif.revenuFiscalReference,
    nombrePersonnes: donnees.declaratif.nombrePersonnes,
    codeDepartement: donnees.codeDepartement,
  });
  const texte = texteAnnotationControle(resultat);
  const ids = donnees.demarcheNumero ? idsAnnotationsInstruction(donnees.demarcheNumero) : {};
  // Géocodage seulement si l'une des deux annotations l'utilise : c'est un appel BAN par contrôle.
  const localisation = ids.lienCarte || ids.zoneAlea ? await localiserMaison(donnees.adresseMaison) : null;
  const annotations = annotationsInstruction(donnees.demarcheNumero, texte, tranche, localisation);
  const zoneSuivie = Boolean(ids.zoneAlea) && localisation !== null;
  const controle = {
    numero,
    resultat,
    tranche,
    localisation,
    texte,
    annotations,
    annotationsEcrites: [] as AnnotationDn[],
    zoneAleaEnAttente: zoneSuivie && localisation.zoneEnAttente,
    zoneAleaReleveeParParcelle: zoneSuivie && localisation.zoneReleveeParParcelle,
    champsModifiesAt: donnees.champsModifiesAt,
  };

  if (annotations.length === 0) return { ...controle, issue: "annotation_non_configuree" };
  // Chaque écriture s'inscrit dans l'historique DN du dossier : on n'y ajoute pas de bruit.
  const aEcrire = annotations.filter((a) => donnees.annotations[a.id] !== a.valeur);
  if (aEcrire.length === 0) return { ...controle, issue: "inchangee" };
  if (!options.appliquer) return { ...controle, issue: "simulation" };

  await graphqlClient.modifierAnnotations({
    dossierId: donnees.dossierId,
    instructeurId: getServerEnv().DEMARCHES_SIMPLIFIEES_INSTRUCTEUR_ID,
    annotations: aEcrire.map(({ id, value }) => ({ id, value })),
  });
  return { ...controle, annotationsEcrites: aEcrire.map((a) => a.cle), issue: "ecrite" };
}

export interface DossierApresSync {
  id: string;
  step: Step;
  dsNumber: string | null;
  dsDemarcheId: string;
  avisImpotControleAt: Date | null;
  avisImpotChampsModifiesAt: Date | null;
}

/**
 * Contrôle, écrit l'annotation et enregistre le verdict en base. Rien n'est enregistré sans
 * écriture effective (ou déjà à jour), ni avec une zone d'aléa en attente, pour retenter au passage suivant.
 */
export async function controlerEtEnregistrerAvisImpot(params: {
  dossierId: string;
  dsNumber: string;
  appliquer: boolean;
  maintenant?: Date;
}): Promise<ControleAvisImpotDossier | null> {
  const maintenant = params.maintenant ?? new Date();
  const controle = await controlerEtAnnoterAvisImpot(Number(params.dsNumber), {
    appliquer: params.appliquer,
    maintenant,
  });
  const abouti = controle?.issue === "ecrite" || controle?.issue === "inchangee";
  if (controle && params.appliquer && abouti && !controle.zoneAleaEnAttente) {
    await enregistrerControleAvisImpot(params.dossierId, {
      statut: statutAnnotationControle(controle.resultat),
      controleAt: maintenant,
      champsModifiesAt: controle.champsModifiesAt ? new Date(controle.champsModifiesAt) : null,
    });
  }
  return controle;
}

export interface ResultatAnnotationsApresSync {
  entree: AnnotationsDnEntree;
  verdict: VerdictControleDn;
  /** Compté au niveau du run seulement, comme le verdict : jamais rattaché à un parcours. */
  zoneAleaReleveeParParcelle: boolean;
}

/**
 * Appelé par le CRON après la sync d'un dossier. Renvoie null quand aucun contrôle n'était dû ;
 * une erreur DN remonte à l'appelant, qui la trace dans l'historique du run.
 */
export async function controlerAvisImpotApresSync(params: {
  dossier: DossierApresSync;
  dsStatus: DSStatus | null;
  champsModifiesAt: string | undefined;
  maintenant?: Date;
}): Promise<ResultatAnnotationsApresSync | null> {
  const { dossier, dsStatus, champsModifiesAt } = params;
  const aControler = doitControlerAvisImpot({
    step: dossier.step,
    dsStatus,
    controleAt: dossier.avisImpotControleAt,
    champsModifiesAtControle: dossier.avisImpotChampsModifiesAt,
    champsModifiesAtDn: champsModifiesAt,
  });
  if (!aControler || !dossier.dsNumber || !estInstructionAutomatiqueActive(Number(dossier.dsDemarcheId))) return null;

  const controle = await controlerEtEnregistrerAvisImpot({
    dossierId: dossier.id,
    dsNumber: dossier.dsNumber,
    appliquer: true,
    maintenant: params.maintenant,
  });
  if (!controle || (controle.issue !== "ecrite" && controle.issue !== "inchangee")) return null;
  const adresseNonGeocodee = controle.localisation !== null && controle.localisation.point === null;
  return {
    entree: {
      issue: controle.issue,
      annotationsEcrites: controle.annotationsEcrites,
      ...(adresseNonGeocodee && { adresseNonGeocodee }),
      ...(controle.zoneAleaEnAttente && { zoneAleaEnAttente: true }),
    },
    verdict: statutAnnotationControle(controle.resultat),
    zoneAleaReleveeParParcelle: controle.zoneAleaReleveeParParcelle,
  };
}
