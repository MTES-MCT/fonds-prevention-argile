"use client";

import { useEffect, useMemo, useRef } from "react";
import { useSimulateurFormulaire } from "../hooks/useSimulateurFormulaire";
import { SimulateurStep } from "../domain/value-objects/simulateur-step.enum";
import { useMatomo } from "@/shared/components/Matomo/useMatomo";
import { useAuth } from "@/features/auth/client";
import { migrateSimulationDataToDatabase } from "@/features/parcours/core/actions/parcours-simulateur-rga-migration.actions";
import { encryptRGAData } from "../actions/encrypt-rga-data.actions";
import { enregistrerSimulationAnonymeAction } from "../actions/enregistrer-simulation-anonyme.actions";
import { toSimulationAnonymePayload } from "../domain/value-objects/simulation-anonyme-payload";
import { resolvePartner } from "@/shared/domain/partners";

// Steps
import {
  StepIntro,
  StepTypeLogement,
  StepAdresse,
  StepCaracteristiques,
  StepEtatMaison,
  StepMitoyennete,
  StepIndemnisation,
  StepCatastrophesNaturelles,
  StepAssurance,
  StepProprietaire,
  StepRevenus,
} from "./steps";

// Results
import { ResultEdition, ResultEligible, ResultNonEligible } from "./results";
import { AvisEnDirect } from "@/features/avis/components/AvisEnDirect";
import { MATOMO_EVENTS } from "@/shared/constants";
import { SIMULATEUR_STEP_EVENTS } from "../domain";
import { useSimulateurStore, selectEditMode } from "../stores/simulateur.store";
import { useSimulateurContext } from "./shared/SimulateurContext";
import { getClientEnv } from "@/shared/config/env.config";
import type { MatomoCustomDimension } from "@/shared/components/Matomo/useMatomo";

interface SimulateurFormulaireProps {
  /**
   * Slug partenaire (ex: "maif"), si fourni en server-side via le param URL `?partner=`.
   * Si absent, le composant détecte automatiquement via `document.referrer`.
   */
  partner?: string | null;
}

/**
 * Composant orchestrateur du simulateur d'éligibilité
 */
export function SimulateurFormulaire({ partner: partnerProp = null }: SimulateurFormulaireProps = {}) {
  const {
    isLoading,
    currentStep,
    answers,
    checks,
    numeroEtape,
    totalEtapes,
    canGoBack,
    isEligible,
    start,
    submitAnswer,
    goBack,
    reset,
    commitToRGAStore,
  } = useSimulateurFormulaire();

  const editMode = useSimulateurStore(selectEditMode);
  const { customResultComponent, onSave } = useSimulateurContext();
  // Écrans de correction et wizard des agents : pas des simulations de visiteurs (ADR-0059).
  const horsStatistiques = editMode || Boolean(onSave) || Boolean(customResultComponent);
  const { trackEvent } = useMatomo();
  const { isAuthenticated } = useAuth();
  const previousStepRef = useRef<SimulateurStep | null>(null);

  // Résolution du partenaire : prop server (URL ?partner=) en priorité, sinon document.referrer
  // Calculé une seule fois au montage (après hydratation, donc côté navigateur uniquement).
  const partner = useMemo(() => {
    if (typeof window === "undefined") return partnerProp ?? null;
    return resolvePartner(partnerProp, document.referrer);
  }, [partnerProp]);

  // Scroll to top à chaque changement d'étape
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [currentStep]);

  // Connecté, on écrit en base ici : la migration ne tourne que sur /mon-compte, où un non-éligible
  // ne repasse pas (ADR-0034). Le ref évite la boucle : `saveRGA` re-rend et recrée `commitToRGAStore`.
  const hasCommittedRef = useRef(false);
  useEffect(() => {
    if (isLoading) return;
    if (currentStep !== SimulateurStep.RESULTAT) {
      hasCommittedRef.current = false;
      return;
    }
    // `onSave` marque les écrans d'édition : ceinture si `editMode` n'est pas encore posé.
    if (editMode || onSave || hasCommittedRef.current) return;
    hasCommittedRef.current = true;
    commitToRGAStore();
    if (isAuthenticated) {
      migrateSimulationDataToDatabase(answers).then((result) => {
        if (!result.success) console.error("[Simulateur] Enregistrement de la simulation échoué:", result.error);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, currentStep, editMode, isAuthenticated, onSave]);

  // Tracking Matomo à chaque changement d'étape
  useEffect(() => {
    // Sur le premier render (montage / réhydratation sessionStorage), on synchronise
    // previousStepRef avec currentStep sans tracker : sinon un user qui reprend le
    // parcours depuis TYPE_LOGEMENT re-tracke cette étape sans avoir refait start.
    const isFirstRender = previousStepRef.current === null;
    if (previousStepRef.current === currentStep) return;
    previousStepRef.current = currentStep;
    if (isFirstRender) return;

    // Lire answers depuis le store (pas via closure pour éviter les re-fires)
    const currentAnswers = useSimulateurStore.getState().simulation.answers;
    const codeDepartement = currentAnswers.logement?.code_departement;
    const communeNom = currentAnswers.logement?.commune_nom;
    const deptDimensionId = getClientEnv().NEXT_PUBLIC_MATOMO_DIMENSION_DEPARTEMENT_ID;
    const communeDimensionId = getClientEnv().NEXT_PUBLIC_MATOMO_DIMENSION_COMMUNE_ID;

    const dimensions: MatomoCustomDimension[] = [];
    if (codeDepartement && deptDimensionId) {
      dimensions.push({ id: Number(deptDimensionId), value: String(codeDepartement) });
    }
    if (communeNom && communeDimensionId) {
      dimensions.push({ id: Number(communeDimensionId), value: String(communeNom) });
    }
    const customDimensions = dimensions.length > 0 ? dimensions : undefined;

    // Tracker selon l'étape
    if (currentStep === SimulateurStep.RESULTAT) {
      if (isEligible) {
        trackEvent(MATOMO_EVENTS.SIMULATEUR_RESULT_ELIGIBLE, undefined, customDimensions);
      } else {
        trackEvent(MATOMO_EVENTS.SIMULATEUR_RESULT_NON_ELIGIBLE, undefined, customDimensions);
      }
      if (!horsStatistiques) {
        // Sans attendre : l'enregistrement ne doit ni retarder ni faire échouer l'affichage du résultat.
        enregistrerSimulationAnonymeAction(toSimulationAnonymePayload(currentAnswers, partner)).catch(() => {});
      }
    } else if (currentStep !== SimulateurStep.INTRO) {
      const eventName = SIMULATEUR_STEP_EVENTS[currentStep];
      if (eventName) {
        trackEvent(eventName, undefined, customDimensions);
      }
    }
  }, [currentStep, isEligible, trackEvent, horsStatistiques, partner]);

  // Wrapper pour start avec tracking
  const handleStart = () => {
    trackEvent(MATOMO_EVENTS.SIMULATEUR_START);
    start();
  };

  // Loading state (hydratation SSR)
  if (isLoading) {
    return (
      <div className="fr-container fr-py-4w">
        <div className="fr-grid-row fr-grid-row--center">
          <div className="fr-col-12 fr-col-md-8 fr-col-lg-6">
            <p>Chargement...</p>
          </div>
        </div>
      </div>
    );
  }

  // Props communes pour les étapes
  const stepProps = {
    numeroEtape: numeroEtape ?? 0,
    totalEtapes,
    canGoBack,
    onSubmit: submitAnswer,
    onBack: goBack,
  };

  // Gestion de la connexion FranceConnect
  const handleContinueToFC = async () => {
    commitToRGAStore();

    // Append le partenaire détecté à l'URL pour que la page /connexion puisse poser un cookie
    // first-party qui survivra au redirect FranceConnect (cf. Phase B partner tracking).
    const partnerQs = partner ? `&partner=${encodeURIComponent(partner)}` : "";
    const baseUrl = `/connexion?redirect=/parcours${partnerQs}`;

    // Si on est dans une iframe, ouvrir dans une nouvelle fenêtre
    // Sinon, naviguer normalement
    const isInIframe = window !== window.parent;

    if (isInIframe) {
      // En mode iframe, ouvrir la fenêtre AVANT l'appel async pour éviter le blocage popup Safari.
      // Safari n'autorise window.open() qu'en contexte synchrone d'un geste utilisateur.
      const fcWindow = window.open(baseUrl, "_blank");

      try {
        const result = await encryptRGAData(answers);

        if (result.success && fcWindow && !fcWindow.closed) {
          // Rediriger la fenêtre pré-ouverte avec les données chiffrées
          fcWindow.location.href = `${baseUrl}#d=${result.encrypted}`;
        }
        // Si chiffrement échoué, la fenêtre est déjà sur le fallback OK
      } catch (error) {
        console.error("[SimulateurFormulaire] Server action encryptRGAData échouée (possible redéploiement):", error);
        // La fenêtre est déjà ouverte sur le fallback, rien à faire
      }
    } else {
      window.location.href = baseUrl;
    }
  };

  // Switch sur l'étape courante
  switch (currentStep) {
    case SimulateurStep.INTRO:
      return <StepIntro onStart={handleStart} />;

    case SimulateurStep.TYPE_LOGEMENT:
      return <StepTypeLogement {...stepProps} initialValue={answers.logement?.type} />;

    case SimulateurStep.ADRESSE:
      return (
        <StepAdresse
          {...stepProps}
          initialValue={{
            adresse: answers.logement?.adresse,
            commune: answers.logement?.commune,
            commune_nom: answers.logement?.commune_nom,
            code_departement: answers.logement?.code_departement,
            code_region: answers.logement?.code_region,
            coordonnees: answers.logement?.coordonnees,
            clef_ban: answers.logement?.clef_ban,
            epci: answers.logement?.epci,
            zone_dexposition: answers.logement?.zone_dexposition,
            rnb: answers.logement?.rnb,
          }}
        />
      );

    case SimulateurStep.CARACTERISTIQUES:
      return (
        <StepCaracteristiques
          {...stepProps}
          initialValue={{
            annee_de_construction: answers.logement?.annee_de_construction,
            niveaux: answers.logement?.niveaux,
          }}
        />
      );

    case SimulateurStep.ETAT_MAISON:
      return <StepEtatMaison {...stepProps} initialValue={answers.rga?.sinistres} />;

    case SimulateurStep.MITOYENNETE:
      return <StepMitoyennete {...stepProps} initialValue={answers.logement?.mitoyen} />;

    case SimulateurStep.INDEMNISATION:
      return (
        <StepIndemnisation
          {...stepProps}
          initialValue={{
            dejaIndemnise: answers.rga?.indemnise_indemnise_rga,
            avantJuillet2025: answers.rga?.indemnise_avant_juillet_2025,
            avantJuillet2015: answers.rga?.indemnise_avant_juillet_2015,
            montant: answers.rga?.indemnise_montant_indemnite,
          }}
        />
      );

    case SimulateurStep.CATASTROPHES_NATURELLES:
      return <StepCatastrophesNaturelles {...stepProps} initialValue={answers.rga?.demande_catnat_en_cours} />;

    case SimulateurStep.ASSURANCE:
      return <StepAssurance {...stepProps} initialValue={answers.rga?.assure} />;

    case SimulateurStep.PROPRIETAIRE:
      return <StepProprietaire {...stepProps} initialValue={answers.logement?.proprietaire_occupant} />;

    case SimulateurStep.REVENUS:
      return (
        <StepRevenus
          {...stepProps}
          initialValue={{
            nombrePersonnes: answers.menage?.personnes,
            revenuFiscalReference: answers.menage?.revenu_rga,
          }}
        />
      );

    case SimulateurStep.RESULTAT:
      // Composant de résultat injecté via le context (mode embedded, ex: wizard invitation).
      // Prend la priorité sur ResultEdition pour permettre un layout custom.
      if (customResultComponent && checks) {
        return customResultComponent({ checks, isEligible, onBack: goBack, onRestart: reset });
      }

      // Mode édition agent : vue résultat dédiée
      if (editMode && checks) {
        return <ResultEdition checks={checks} isEligible={isEligible} onBack={goBack} onRestart={reset} />;
      }

      if (checks) {
        // `onSave` marque un écran d'édition : l'avis ne concerne que la simulation publique.
        const avis = onSave ? null : (
          <AvisEnDirect
            sujet="simulateur"
            simulationEligible={isEligible}
            codeDepartement={answers.logement?.code_departement}
          />
        );
        return isEligible ? (
          <ResultEligible
            checks={checks}
            onContinue={handleContinueToFC}
            onRestart={reset}
            onBack={goBack}
            avis={avis}
          />
        ) : (
          <ResultNonEligible checks={checks} onRestart={reset} onBack={goBack} avis={avis} />
        );
      }

      console.error("[SimulateurFormulaire] État incohérent à l'étape RESULTAT", {
        isEligible,
        checks,
        answers,
        hasResult: !!useSimulateurFormulaire,
      });

      return (
        <div className="fr-container fr-py-4w">
          <p>Une erreur est survenue. Veuillez recommencer.</p>
          <button className="fr-btn" onClick={reset}>
            Recommencer
          </button>
        </div>
      );

    default:
      return (
        <div className="fr-container fr-py-4w">
          <p>Étape inconnue. Veuillez recommencer.</p>
          <button className="fr-btn" onClick={reset}>
            Recommencer
          </button>
        </div>
      );
  }
}
