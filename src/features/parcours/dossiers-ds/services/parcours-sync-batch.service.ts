import { parcoursRepo, syncRunRepo } from "@/shared/database/repositories";
import { SyncRunStatus, SyncRunTrigger } from "@/shared/domain/value-objects/sync-run-status.enum";
import { Status } from "@/shared/domain/value-objects/status.enum";
import { Step } from "@/shared/domain/value-objects/step.enum";
import { DSStatus } from "@/shared/domain/value-objects/ds-status.enum";
import { moveToNextStep } from "@/features/parcours/core/services";
import type { DsStatusChange } from "@/shared/database/schema/sync-run-entries";
import {
  ajouterAuBilanAnnotationsDn,
  ajouterChorusAuBilan,
  type BilanAnnotationsDn,
  bilanAnnotationsDnVide,
  type AnnotationDn,
  type AnnotationsDnEntree,
  CHORUS_REPORTES,
  type ChorusReporte,
  type StatutsChorus,
  type VerdictControleDn,
} from "@/shared/domain/value-objects/bilan-annotations-dn";
import { getAllDossiersByParcours } from "./dossier-ds.service";
import { recomputeParcoursStatus, syncDossierStatus } from "./ds-sync.service";
import { renseignerMandatFinancierSiInconnu } from "../../amo/services/mandat-financier.service";
import { estMandatFinancierDeclareDansDn } from "../domain/mandat-financier-dn";
import { controlerAvisImpotApresSync } from "./controle-avis-impot.service";
import { synchroniserChorus } from "./chorus-sync.service";
import { completerLienFpa } from "./lien-fpa.service";

/**
 * Synchronisation batch des parcours (CRON et déclenchement manuel super-admin).
 *
 * Doc de référence : `docs/parcours/FLOW-AND-SYNC.md` (§4 CRON et historique).
 *
 * Pour chaque parcours actif :
 * 1. Sync de tous ses dossiers DS (mise à jour de `ds_status`)
 * 2. Recompute du `current_status` à partir du dossier de `current_step`
 * 3. Progression auto (`moveToNextStep`) si VALIDE et pas dernière étape
 * 4. Trace des changements dans `sync_run_entries`
 */

export type SyncRunResult =
  | {
      skipped: false;
      runId: string;
      status: SyncRunStatus;
      totalScanned: number;
      totalUpdated: number;
      totalErrors: number;
    }
  | {
      skipped: true;
      reason: string;
      existingRunId: string;
    };

const SLEEP_BETWEEN_PARCOURS_MS = 150;

/**
 * Au-delà de ce seuil, un run encore "pending" (finished_at IS NULL) est considéré
 * comme zombie : on le finalise en `error` et on lance un nouveau run.
 * Doit être > maxDuration de la route /api/cron/sync-parcours (5 min) avec marge.
 */
const STALE_RUN_THRESHOLD_MS = 30 * 60 * 1000; // 30 min

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function runSyncBatch(triggeredBy: SyncRunTrigger): Promise<SyncRunResult> {
  // Verrou anti-runs concurrents : si un run est déjà en cours, on skip
  // (ou on l'expire et on continue s'il est zombie).
  const pending = await syncRunRepo.findPendingRun();
  if (pending) {
    const ageMs = Date.now() - new Date(pending.startedAt).getTime();
    if (ageMs < STALE_RUN_THRESHOLD_MS) {
      return {
        skipped: true,
        reason: `Un run est déjà en cours (${pending.id}), démarré il y a ${Math.round(ageMs / 1000)}s.`,
        existingRunId: pending.id,
      };
    }
    // Run zombie : on le finalise en erreur et on continue
    await syncRunRepo.finalizeRun(pending.id, {
      status: SyncRunStatus.ERROR,
      totalParcoursScanned: pending.totalParcoursScanned,
      totalParcoursUpdated: pending.totalParcoursUpdated,
      totalErrors: pending.totalErrors,
      errorSummary: `Run zombie auto-expiré après ${Math.round(ageMs / 60000)} min sans finished_at.`,
    });
  }

  const run = await syncRunRepo.createRun(triggeredBy);

  const parcoursList = await parcoursRepo.findActiveForSync();

  let totalUpdated = 0;
  let totalErrors = 0;
  const errorMessages: string[] = [];
  let bilanAnnotationsDn = bilanAnnotationsDnVide();

  for (const parcours of parcoursList) {
    try {
      const result = await syncOneParcours(parcours.id, parcours.userId);

      const changedSomething =
        result.dsChanges.length > 0 ||
        result.stepAdvanced ||
        result.statusBefore !== result.statusAfter ||
        result.stepBefore !== result.stepAfter;
      const hadErrors = result.errors.length > 0;
      // Un contrôle lancé ou un lien complété mérite sa ligne, même sans rien écrire : on voit ce qui a tourné.
      const controleLance = result.annotationsDn !== null;
      bilanAnnotationsDn = ajouterChorusAuBilan(
        bilanAnnotationsDn,
        result.chorusStatuts,
        result.annotationsDn?.echecChorus ?? false
      );
      if (result.annotationsDn) {
        bilanAnnotationsDn = ajouterAuBilanAnnotationsDn(
          bilanAnnotationsDn,
          result.annotationsDn,
          result.verdictControle,
          result.zoneAleaReleveeParParcelle
        );
      }

      if (changedSomething || hadErrors || controleLance) {
        await syncRunRepo.addEntry({
          syncRunId: run.id,
          parcoursId: parcours.id,
          stepBefore: result.stepBefore,
          stepAfter: result.stepAfter,
          statusBefore: result.statusBefore,
          statusAfter: result.statusAfter,
          dsStatusChanges: result.dsChanges,
          stepAdvanced: result.stepAdvanced,
          error: hadErrors ? result.errors.join(" | ") : undefined,
          annotationsDn: result.annotationsDn ?? undefined,
        });
        if (changedSomething) totalUpdated++;
      }

      if (hadErrors) {
        totalErrors++;
        errorMessages.push(`parcours ${parcours.id}: ${result.errors.join(" | ")}`);
      }
    } catch (error) {
      totalErrors++;
      const message = error instanceof Error ? error.message : String(error);
      errorMessages.push(`parcours ${parcours.id}: ${message}`);
      try {
        await syncRunRepo.addEntry({
          syncRunId: run.id,
          parcoursId: parcours.id,
          stepBefore: parcours.currentStep,
          stepAfter: parcours.currentStep,
          statusBefore: parcours.currentStatus,
          statusAfter: parcours.currentStatus,
          dsStatusChanges: [],
          stepAdvanced: false,
          error: message,
        });
      } catch (logError) {
        console.error("Impossible d'enregistrer l'erreur de sync:", logError);
      }
    }

    if (parcoursList.length > 1) {
      await sleep(SLEEP_BETWEEN_PARCOURS_MS);
    }
  }

  // Détermination du statut final
  let status: SyncRunStatus;
  if (totalErrors === 0) {
    status = SyncRunStatus.SUCCESS;
  } else if (totalErrors === parcoursList.length && parcoursList.length > 0) {
    status = SyncRunStatus.ERROR;
  } else {
    status = SyncRunStatus.PARTIAL;
  }

  if (bilanAnnotationsDn.chorus) console.info(resumerChorusPourLogs(bilanAnnotationsDn.chorus));

  await syncRunRepo.finalizeRun(run.id, {
    status,
    totalParcoursScanned: parcoursList.length,
    totalParcoursUpdated: totalUpdated,
    totalErrors,
    errorSummary: errorMessages.length > 0 ? errorMessages.slice(0, 20).join("\n") : null,
    bilanAnnotationsDn,
  });

  return {
    skipped: false,
    runId: run.id,
    status,
    totalScanned: parcoursList.length,
    totalUpdated,
    totalErrors,
  };
}

interface SyncOneResult {
  stepBefore: Step;
  stepAfter: Step;
  statusBefore: Status;
  statusAfter: Status;
  dsChanges: DsStatusChange[];
  stepAdvanced: boolean;
  errors: string[];
  /** Null quand le CRON n'a ni contrôlé l'avis ni touché au lien FPA de ce parcours. */
  annotationsDn: AnnotationsDnEntree | null;
  verdictControle: VerdictControleDn | null;
  zoneAleaReleveeParParcelle: boolean;
  chorusStatuts: StatutsChorus | null;
}

async function syncOneParcours(parcoursId: string, userId: string): Promise<SyncOneResult> {
  const before = await parcoursRepo.findById(parcoursId);
  if (!before) {
    throw new Error("Parcours introuvable");
  }

  const dossiers = await getAllDossiersByParcours(parcoursId);
  const dsChanges: DsStatusChange[] = [];
  const dossierErrors: string[] = [];
  let annotationsDn: AnnotationsDnEntree | null = null;
  let verdictControle: VerdictControleDn | null = null;
  let zoneAleaReleveeParParcelle = false;
  const liensEcrits: AnnotationDn[] = [];
  let echecLienFpa = false;
  const chorusReportes: ChorusReporte[] = [];
  let chorusStatuts: StatutsChorus | null = null;
  let echecChorus = false;
  let etapeCouranteNonRelue = false;

  // 1. Synchronise tous les dossiers (sans toucher au current_status du parcours).
  //    On garde tous les dossiers en sync DS pour rester cohérent côté historique,
  //    même si seul celui de current_step pilote le current_status.
  for (const dossier of dossiers) {
    if (!dossier.dsNumber) continue;

    const result = await syncDossierStatus(parcoursId, dossier.step, dossier.dsNumber);
    if (result.success && result.data?.updated && result.data.oldStatus && result.data.newStatus) {
      dsChanges.push({
        step: dossier.step,
        oldDsStatus: result.data.oldStatus as DSStatus,
        newDsStatus: result.data.newStatus as DSStatus,
      });
    } else if (!result.success) {
      // Échec de sync d'un dossier (ex: unauthorized côté DS) : on le collecte au lieu
      // de l'ignorer silencieusement, pour le tracer dans l'historique du run.
      dossierErrors.push(`${dossier.step}: ${result.error}`);
      if (dossier.step === before.currentStep) etapeCouranteNonRelue = true;
    }

    if (result.success && result.data?.dossierDnId && result.data.annotations) {
      // Hors erreurs du run : un lien manquant ne dit rien de la synchro, et le diagnostic lit ces erreurs.
      try {
        const ecrit = await completerLienFpa({
          parcoursId,
          step: dossier.step,
          dsNumber: dossier.dsNumber,
          dsDemarcheId: dossier.dsDemarcheId,
          dossierDnId: result.data.dossierDnId,
          annotations: result.data.annotations,
        });
        if (ecrit) liensEcrits.push("lienFpa");
      } catch (error) {
        console.warn(`Lien FPA non complété (parcours ${parcoursId}, ${dossier.step}) :`, error);
        echecLienFpa = true;
      }
    }

    if (dossier.step === Step.ELIGIBILITE && result.success && result.data?.annotations) {
      // Hors erreurs du run : un suivi Chorus manqué sera repris au passage suivant.
      try {
        chorusStatuts = await synchroniserChorus(dossier, result.data.annotations);
        chorusReportes.push(...CHORUS_REPORTES.filter((nom) => chorusStatuts?.[nom] === "reporte"));
      } catch (error) {
        console.warn(`Suivi Chorus non reporté (parcours ${parcoursId}) :`, error);
        echecChorus = true;
      }
    }

    if (
      dossier.step === Step.ELIGIBILITE &&
      result.success &&
      estMandatFinancierDeclareDansDn(result.data?.reponseMandataire)
    ) {
      // Best-effort : ne remplit qu'un mandat inconnu, jamais une réponse déjà donnée par l'AMO.
      try {
        if (await renseignerMandatFinancierSiInconnu(parcoursId)) {
          console.info(`Mandat financier repris de DN (parcours ${parcoursId})`);
        }
      } catch (error) {
        console.warn(`Mandat financier non repris de DN (parcours ${parcoursId}) :`, error);
      }
    }

    if (dossier.step === Step.ELIGIBILITE && result.success && !result.data?.notObserved) {
      // Best-effort : un échec est tracé dans le run sans bloquer la sync, et retenté au suivant.
      try {
        const controle = await controlerAvisImpotApresSync({
          dossier,
          dsStatus: (result.data?.newStatus as DSStatus | undefined) ?? null,
          champsModifiesAt: result.data?.champsModifiesAt,
        });
        if (controle) {
          annotationsDn = controle.entree;
          verdictControle = controle.verdict;
          zoneAleaReleveeParParcelle = controle.zoneAleaReleveeParParcelle;
        }
      } catch (error) {
        dossierErrors.push(`avis-impot: ${error instanceof Error ? error.message : String(error)}`);
        annotationsDn = { issue: "echec", annotationsEcrites: [] };
      }
    }
  }

  if (liensEcrits.length > 0 || echecLienFpa || chorusReportes.length > 0 || echecChorus) {
    annotationsDn = {
      issue: annotationsDn?.issue ?? null,
      annotationsEcrites: [...(annotationsDn?.annotationsEcrites ?? []), ...liensEcrits],
      ...(annotationsDn?.adresseNonGeocodee && { adresseNonGeocodee: true }),
      ...(annotationsDn?.zoneAleaEnAttente && { zoneAleaEnAttente: true }),
      ...(echecLienFpa && { echecLienFpa }),
      ...(chorusReportes.length > 0 && { chorusReporte: chorusReportes }),
      ...(echecChorus && { echecChorus }),
    };
  }

  // 2. Recalcule current_status à partir du dossier de current_step uniquement.
  await recomputeParcoursStatus(parcoursId);

  // 3. Relire pour avoir le current_status à jour
  const afterSync = await parcoursRepo.findById(parcoursId);
  if (!afterSync) {
    throw new Error("Parcours disparu pendant la synchro");
  }

  // Si le statut courant est VALIDE, on appelle moveToNextStep dans tous les cas :
  // - étape non finale → progression vers l'étape suivante (TODO)
  // - étape finale (factures) → markAsCompleted en interne, sort le parcours
  //   de findActiveForSync au prochain run.
  let stepAdvanced = false;
  let final = afterSync;
  // Un VALIDE non relu dans DN peut être périmé ; une étape changée en cours de synchro n'a pas été relue.
  const etapeConfirmee = !etapeCouranteNonRelue && afterSync.currentStep === before.currentStep;
  if (afterSync.currentStatus === Status.VALIDE && etapeConfirmee) {
    const progression = await moveToNextStep(userId);
    if (progression.success && !progression.data.complete) {
      stepAdvanced = true;
    }
    // Re-lecture seulement si on a appelé moveToNextStep (qui modifie potentiellement
    // currentStep, currentStatus, et/ou completedAt).
    const refreshed = await parcoursRepo.findById(parcoursId);
    if (!refreshed) {
      throw new Error("Parcours disparu après progression");
    }
    final = refreshed;
  }

  return {
    stepBefore: before.currentStep,
    stepAfter: final.currentStep,
    statusBefore: before.currentStatus,
    statusAfter: final.currentStatus,
    dsChanges,
    stepAdvanced,
    errors: dossierErrors,
    annotationsDn,
    verdictControle,
    zoneAleaReleveeParParcelle,
    chorusStatuts,
  };
}

// Une ligne par run : pour chaque valeur Chorus, combien de dossiers l'ont reportée, laissée inchangée ou trouvée absente de DN.
function resumerChorusPourLogs(chorus: NonNullable<BilanAnnotationsDn["chorus"]>): string {
  const parties = CHORUS_REPORTES.map((nom) => {
    const c = chorus.statuts[nom];
    return `${nom}=${c.reporte} reporté/${c.inchange} inchangé/${c.absent} absent`;
  });
  return `[chorus] ${chorus.lus} dossier(s) d'éligibilité lu(s) : ${parties.join(", ")}, ${chorus.echecs} échec(s)`;
}
