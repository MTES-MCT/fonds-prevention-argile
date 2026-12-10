"use client";

import { useState, useTransition, useEffect, useRef, useId } from "react";
import {
  QUALIFICATION_DECISIONS,
  QualificationDecision,
  RAISONS_INELIGIBILITE,
} from "@/features/backoffice/espace-agent/prospects/domain/types";
import { qualifyProspectAction } from "@/features/backoffice/espace-agent/prospects/actions/qualify-prospect.actions";
import { AccompagnementSouhaite } from "@/shared/domain/value-objects/accompagnement-souhaite.enum";

interface QualificationInitialValues {
  decision: QualificationDecision;
  actionsRealisees: string[];
  raisonsIneligibilite: string[] | null;
  estMandataireFinancier: boolean | null;
  accompagnementSouhaite: AccompagnementSouhaite | null;
  note: string | null;
}

/** Libellés de la question posée là où le demandeur a le choix de son accompagnement. */
const OPTIONS_ACCOMPAGNEMENT = [
  { value: AccompagnementSouhaite.ACCOMPAGNEMENT, label: "Oui, il souhaite être accompagné par un AMO" },
  { value: AccompagnementSouhaite.AUTONOMIE, label: "Non, il gère ses démarches seul" },
  { value: AccompagnementSouhaite.INCONNU, label: "Il ne sait pas encore" },
] as const;

interface QualificationFormProps {
  parcoursId: string;
  /** L'AMO est-il imposé ? Si oui, la question de l'accompagnement ne se pose pas. */
  amoObligatoire: boolean;
  /** AMO proposées pour le territoire : au-delà d'une, l'agent choisit celle à solliciter. */
  amosTerritoire: { id: string; nom: string }[];
  onSuccess: () => void;
  onCancel?: () => void;
  /** Mode mise à jour : change le libellé du bouton et l'ordre des boutons */
  isUpdate?: boolean;
  /** Valeurs initiales pour préremplir le formulaire (mode mise à jour) */
  initialValues?: QualificationInitialValues;
}

/**
 * Parse un tableau de valeurs pouvant contenir "autre:précision".
 * Retourne les valeurs normalisées (avec "autre" sans suffix) et la précision extraite.
 */
function parseValuesWithAutre(values: string[]): { normalized: string[]; precision: string } {
  let precision = "";
  const normalized = values.map((v) => {
    if (v.startsWith("autre:")) {
      precision = v.slice("autre:".length);
      return "autre";
    }
    return v;
  });
  return { normalized, precision };
}

/** Textes de la modale de confirmation selon la décision */
const CONFIRM_CONFIG: Record<QualificationDecision, { title: string; description: string; button: string }> = {
  [QualificationDecision.ELIGIBLE]: {
    title: "Confirmer l\u2019\u00e9ligibilit\u00e9 du demandeur ?",
    description:
      "Le dossier passera en statut \u201c<strong>\u00e9ligible</strong>\u201d. Vous pourrez toujours le mettre \u00e0 jour tant qu\u2019il n\u2019est pas transf\u00e9r\u00e9 \u00e0 l\u2019AMO ou supprim\u00e9 par le demandeur.",
    button: "Confirmer l\u2019\u00e9ligibilit\u00e9",
  },
  [QualificationDecision.A_QUALIFIER]: {
    title: "Confirmer la mise en attente ?",
    description:
      "Le dossier passera en statut \u201c<strong>\u00e0 qualifier</strong>\u201d. Vous pourrez le requalifier \u00e0 tout moment.",
    button: "Confirmer",
  },
  [QualificationDecision.NON_ELIGIBLE]: {
    title: "Confirmer la non-\u00e9ligibilit\u00e9 du demandeur ?",
    description:
      "Le prospect sera <strong>archiv\u00e9</strong>. Vous pourrez le d\u00e9sarchiver \u00e0 tout moment depuis cette page ou depuis la liste des dossiers.",
    button: "Confirmer la non-\u00e9ligibilit\u00e9",
  },
};

/** Liste déroulante multi-select pour les raisons d'inéligibilité */
function RaisonsIneligibiliteSelect({
  raisonsIneligibilite,
  onRaisonChange,
  isAutreRaisonChecked,
  autreRaisonPrecision,
  onAutreRaisonPrecisionChange,
  disabled,
}: {
  raisonsIneligibilite: string[];
  onRaisonChange: (value: string, checked: boolean) => void;
  isAutreRaisonChecked: boolean;
  autreRaisonPrecision: string;
  onAutreRaisonPrecisionChange: (value: string) => void;
  disabled: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Fermer au clic en dehors
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const count = raisonsIneligibilite.length;
  const placeholder =
    count === 0
      ? "Sélectionnez une ou plusieurs raisons"
      : count === 1
        ? "1 raison sélectionnée"
        : `${count} raisons sélectionnées`;

  return (
    <div className="fr-mt-3w" ref={containerRef} style={{ position: "relative" }}>
      <label className="fr-label fr-text--bold fr-mb-1w">
        Merci de préciser les raisons de l&apos;inéligibilité du demandeur
      </label>
      <button
        type="button"
        className="fr-select"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        style={{
          textAlign: "left",
          cursor: "pointer",
          width: "100%",
        }}>
        {placeholder}
      </button>

      {isOpen && (
        <div
          style={{
            position: "absolute",
            zIndex: 10,
            left: 0,
            right: 0,
            backgroundColor: "var(--background-default-grey)",
            border: "1px solid var(--border-default-grey)",
            borderTop: "none",
            borderRadius: "0 0 4px 4px",
            maxHeight: "300px",
            overflowY: "auto",
            padding: "0.5rem 0",
          }}>
          {RAISONS_INELIGIBILITE.map((raison) => (
            <div key={raison.value} style={{ padding: "0.25rem 1rem" }}>
              <div className="fr-checkbox-group fr-checkbox-group--sm">
                <input
                  type="checkbox"
                  id={`raison-${raison.value}`}
                  value={raison.value}
                  checked={raisonsIneligibilite.includes(raison.value)}
                  onChange={(e) => onRaisonChange(raison.value, e.target.checked)}
                  disabled={disabled}
                />
                <label className="fr-label" htmlFor={`raison-${raison.value}`}>
                  {raison.label}
                </label>
              </div>
              {raison.value === "autre" && isAutreRaisonChecked && (
                <div className="fr-input-group fr-mt-1w fr-mb-1w">
                  <input
                    className="fr-input fr-input--sm"
                    type="text"
                    id="autre-raison-precision"
                    aria-label="Précisez la raison"
                    value={autreRaisonPrecision}
                    onChange={(e) => onAutreRaisonPrecisionChange(e.target.value)}
                    disabled={disabled}
                    placeholder="Précisez la raison"
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Formulaire DSFR de qualification d'un prospect.
 * - Checkboxes : actions réalisées
 * - Radios : décision (eligible / a_qualifier / non_eligible)
 * - Checkboxes conditionnelles : raisons d'inéligibilité (si non_eligible)
 * - Textarea : note complémentaire
 * - Modale de confirmation avant soumission
 */
export function QualificationForm({
  parcoursId,
  amoObligatoire,
  amosTerritoire,
  onSuccess,
  onCancel,
  isUpdate,
  initialValues,
}: QualificationFormProps) {
  const [isPending, startTransition] = useTransition();

  // Parse des valeurs initiales (gère le format "autre:précision")
  const initRaisons = initialValues?.raisonsIneligibilite
    ? parseValuesWithAutre(initialValues.raisonsIneligibilite)
    : null;

  // State formulaire
  const [decision, setDecision] = useState<QualificationDecision | "">(initialValues?.decision ?? "");
  const [raisonsIneligibilite, setRaisonsIneligibilite] = useState<string[]>(initRaisons?.normalized ?? []);
  const [autreRaisonPrecision, setAutreRaisonPrecision] = useState(initRaisons?.precision ?? "");
  const [mandataireFinancier, setMandataireFinancier] = useState<boolean | null>(
    initialValues?.estMandataireFinancier ?? null
  );
  const [accompagnement, setAccompagnement] = useState<AccompagnementSouhaite | null>(
    initialValues?.accompagnementSouhaite ?? null
  );
  const [amoChoisie, setAmoChoisie] = useState<string | null>(null);
  const [note, setNote] = useState(initialValues?.note ?? "");
  const [error, setError] = useState<string | null>(null);

  // State modale
  const [isModalOpen, setIsModalOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const uniqueId = useId();
  const modalId = `modal-confirm-qualification-${uniqueId}`;

  const isAutreRaisonChecked = raisonsIneligibilite.includes("autre");

  // Ouvrir/fermer la modale via l'API DSFR
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const modalInstance = (window as any).dsfr?.(dialog)?.modal;
    if (!modalInstance) return;

    if (isModalOpen) {
      modalInstance.disclose();
    } else {
      modalInstance.conceal();
    }
  }, [isModalOpen]);

  // Ecouter la fermeture externe (Escape, clic en dehors)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleConceal = () => {
      setIsModalOpen(false);
    };

    dialog.addEventListener("dsfr.conceal", handleConceal);
    return () => {
      dialog.removeEventListener("dsfr.conceal", handleConceal);
    };
  }, []);

  // Handlers
  function handleRaisonChange(value: string, checked: boolean) {
    setRaisonsIneligibilite((prev) => (checked ? [...prev, value] : prev.filter((v) => v !== value)));
    if (value === "autre" && !checked) {
      setAutreRaisonPrecision("");
    }
  }

  function handleDecisionChange(value: string) {
    setDecision(value as QualificationDecision);
    if (value !== QualificationDecision.NON_ELIGIBLE) {
      setRaisonsIneligibilite([]);
    }
    // Mandataire financier et accompagnement ne se posent que sur un dossier éligible.
    if (value !== QualificationDecision.ELIGIBLE) {
      setMandataireFinancier(null);
      setAccompagnement(null);
      setAmoChoisie(null);
    }
  }

  /** Validation du formulaire → ouvre la modale de confirmation */
  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!decision) {
      setError("Veuillez sélectionner une décision.");
      return;
    }
    if (decision === QualificationDecision.NON_ELIGIBLE && raisonsIneligibilite.length === 0) {
      setError("Veuillez sélectionner au moins une raison d'inéligibilité.");
      return;
    }
    if (decision === QualificationDecision.ELIGIBLE && mandataireFinancier === null) {
      setError("Veuillez indiquer si votre structure est le mandataire financier.");
      return;
    }
    if (questionAccompagnementPosee && accompagnement === null) {
      setError("Veuillez indiquer ce que le demandeur souhaite comme accompagnement.");
      return;
    }
    if (choixAmoRequis && amoChoisie === null) {
      setError("Veuillez indiquer l'AMO à solliciter.");
      return;
    }

    // Validation OK → ouvrir la modale
    setIsModalOpen(true);
  }

  /** Confirmation dans la modale → appel serveur */
  function handleConfirm() {
    if (!decision) return;

    startTransition(async () => {
      const finalRaisons = raisonsIneligibilite.map((r) =>
        r === "autre" && autreRaisonPrecision.trim() ? `autre:${autreRaisonPrecision.trim()}` : r
      );

      const result = await qualifyProspectAction({
        parcoursId,
        decision,
        raisonsIneligibilite: decision === QualificationDecision.NON_ELIGIBLE ? finalRaisons : undefined,
        estMandataireFinancier:
          decision === QualificationDecision.ELIGIBLE ? (mandataireFinancier ?? undefined) : undefined,
        accompagnementSouhaite: questionAccompagnementPosee ? (accompagnement ?? undefined) : undefined,
        entrepriseAmoIdChoisie: choixAmoRequis ? (amoChoisie ?? undefined) : undefined,
        note: note.trim() || undefined,
      });

      // Fermer la modale
      setIsModalOpen(false);

      if (!result.success) {
        setError(result.error);
        return;
      }

      // La suite donnée à l'accompagnement est best-effort : si elle a échoué, l'agent doit
      // le savoir maintenant, sinon il quitte l'écran en croyant avoir passé la main.
      const suite = result.data.suiteAccompagnement;
      if (suite?.issue === "echec") {
        setError(`Qualification enregistrée, mais l'accompagnement n'a pas été mis en place : ${suite.raison}`);
        return;
      }

      // Navigation complète, pas `router.refresh()` : une qualification qui pose une validation
      // fait quitter l'écran prospect, et « Actions réalisées » charge ses données dans un effet
      // client qu'un re-render des Server Components ne remonte pas (§2.10).
      onSuccess();
      window.location.href = result.data.redirectTo ?? window.location.pathname;
    });
  }

  const confirmConfig = decision ? CONFIRM_CONFIG[decision] : null;
  // Là où l'AMO est imposé, il n'y a rien à demander : il est attribué d'office.
  const questionAccompagnementPosee = !amoObligatoire && decision === QualificationDecision.ELIGIBLE;
  // Une AMO sera sollicitée : entre plusieurs, c'est à l'agent de dire laquelle, jamais à l'application.
  const amoSollicitee =
    decision === QualificationDecision.ELIGIBLE &&
    (amoObligatoire || accompagnement === AccompagnementSouhaite.ACCOMPAGNEMENT);
  const choixAmoRequis = amoSollicitee && amosTerritoire.length > 1;

  return (
    <>
      <form onSubmit={handleSubmit}>
        {/* Erreur globale */}
        {error && (
          <div className="fr-alert fr-alert--error fr-alert--sm fr-mb-3w">
            <p>{error}</p>
          </div>
        )}

        {/* 1. Le demandeur est-il éligible au dispositif ? */}
        <fieldset className="fr-fieldset" aria-labelledby="decision-legend">
          <legend className="fr-fieldset__legend fr-text--bold" id="decision-legend">
            1. Le demandeur est-il éligible au dispositif ?
          </legend>
          {QUALIFICATION_DECISIONS.map((d) => (
            <div key={d.value} className="fr-fieldset__element">
              <div className="fr-radio-group">
                <input
                  type="radio"
                  id={`decision-${d.value}`}
                  name="decision"
                  value={d.value}
                  checked={decision === d.value}
                  onChange={() => handleDecisionChange(d.value)}
                  disabled={isPending}
                />
                <label className="fr-label" htmlFor={`decision-${d.value}`}>
                  {d.label}
                </label>
              </div>
            </div>
          ))}
        </fieldset>

        {/* Mandataire financier — uniquement si éligible */}
        {decision === QualificationDecision.ELIGIBLE && (
          <fieldset className="fr-fieldset fr-mt-3w" aria-labelledby="mandataire-legend">
            <legend className="fr-fieldset__legend fr-text--bold" id="mandataire-legend">
              Votre structure est-elle le mandataire financier ?
            </legend>
            <div className="fr-fieldset__element">
              <div className="fr-radio-group">
                <input
                  type="radio"
                  id="mandataire-oui"
                  name="mandataire-financier"
                  checked={mandataireFinancier === true}
                  onChange={() => setMandataireFinancier(true)}
                  disabled={isPending}
                />
                <label className="fr-label" htmlFor="mandataire-oui">
                  Oui, ma structure est le mandataire financier
                </label>
              </div>
            </div>
            <div className="fr-fieldset__element">
              <div className="fr-radio-group">
                <input
                  type="radio"
                  id="mandataire-non"
                  name="mandataire-financier"
                  checked={mandataireFinancier === false}
                  onChange={() => setMandataireFinancier(false)}
                  disabled={isPending}
                />
                <label className="fr-label" htmlFor="mandataire-non">
                  Non
                </label>
              </div>
            </div>
          </fieldset>
        )}

        {/* Accompagnement souhaité — seulement là où le demandeur a le choix */}
        {questionAccompagnementPosee && (
          <fieldset className="fr-fieldset fr-mt-3w" aria-labelledby="accompagnement-legend">
            <legend className="fr-fieldset__legend fr-text--bold" id="accompagnement-legend">
              Le demandeur souhaite-t-il être accompagné ?
            </legend>
            <p className="fr-hint-text fr-mb-2w">
              Sa réponse évite de lui reposer la question sur son espace. « Il ne sait pas encore » lui laisse le choix.
            </p>
            {OPTIONS_ACCOMPAGNEMENT.map((option) => (
              <div key={option.value} className="fr-fieldset__element">
                <div className="fr-radio-group">
                  <input
                    type="radio"
                    id={`accompagnement-${option.value}`}
                    name="accompagnement-souhaite"
                    checked={accompagnement === option.value}
                    onChange={() => setAccompagnement(option.value)}
                    disabled={isPending}
                  />
                  <label className="fr-label" htmlFor={`accompagnement-${option.value}`}>
                    {option.label}
                  </label>
                </div>
              </div>
            ))}
          </fieldset>
        )}

        {/* AMO à solliciter — seulement quand plusieurs couvrent le territoire */}
        {choixAmoRequis && (
          <fieldset className="fr-fieldset fr-mt-3w" aria-labelledby="amo-choisie-legend">
            <legend className="fr-fieldset__legend fr-text--bold" id="amo-choisie-legend">
              Quelle AMO solliciter ?
            </legend>
            <p className="fr-hint-text fr-mb-2w">
              Plusieurs AMO couvrent ce territoire : le dossier est transmis à celle que le demandeur a retenue.
            </p>
            {amosTerritoire.map((amo) => (
              <div key={amo.id} className="fr-fieldset__element">
                <div className="fr-radio-group">
                  <input
                    type="radio"
                    id={`amo-choisie-${amo.id}`}
                    name="amo-choisie"
                    checked={amoChoisie === amo.id}
                    onChange={() => setAmoChoisie(amo.id)}
                    disabled={isPending}
                  />
                  <label className="fr-label" htmlFor={`amo-choisie-${amo.id}`}>
                    {amo.nom}
                  </label>
                </div>
              </div>
            ))}
          </fieldset>
        )}

        {/* Raisons d'inéligibilité — liste déroulante multi-select (conditionnel) */}
        {decision === QualificationDecision.NON_ELIGIBLE && (
          <RaisonsIneligibiliteSelect
            raisonsIneligibilite={raisonsIneligibilite}
            onRaisonChange={handleRaisonChange}
            isAutreRaisonChecked={isAutreRaisonChecked}
            autreRaisonPrecision={autreRaisonPrecision}
            onAutreRaisonPrecisionChange={setAutreRaisonPrecision}
            disabled={isPending}
          />
        )}

        {/* Note complémentaire */}
        <div className="fr-input-group fr-mt-3w">
          <label className="fr-label fr-text--bold" htmlFor="qualification-note">
            2. Note complémentaire
          </label>
          <p className="fr-hint-text fr-mt-2w fr-mb-2w" id="actions-hint">
            Peut aider le demandeur à saisir les raisons de son inéligibilité.
          </p>

          <textarea
            className="fr-input"
            id="qualification-note"
            name="note"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={isPending}
            placeholder="Ajoutez des informations complémentaires si nécessaires"
          />
          <p className="fr-mt-2w fr-text--xs" style={{ color: "#0063CB", marginBottom: 0 }}>
            <span className="fr-icon-info-fill fr-icon--sm fr-mr-1w" aria-hidden="true" />
            Ces informations peuvent être transmises au demandeur
          </p>
        </div>

        {/* Boutons */}
        <div className="fr-btns-group fr-btns-group--inline fr-mt-3w">
          {isUpdate && onCancel && (
            <button type="button" className="fr-btn fr-btn--secondary" onClick={onCancel} disabled={isPending}>
              Annuler
            </button>
          )}
          <button type="submit" className="fr-btn" disabled={isPending}>
            <span className="fr-icon-save-line fr-icon--sm fr-mr-1w" aria-hidden="true" />
            {isPending ? "Enregistrement..." : isUpdate ? "Enregistrer la mise à jour" : "Enregistrer"}
          </button>
          {!isUpdate && onCancel && (
            <button type="button" className="fr-btn fr-btn--secondary" onClick={onCancel} disabled={isPending}>
              Annuler
            </button>
          )}
        </div>
      </form>

      {/* Modale de confirmation */}
      <dialog ref={dialogRef} id={modalId} className="fr-modal" aria-labelledby={`${modalId}-title`}>
        <div className="fr-container fr-container--fluid fr-container-md">
          <div className="fr-grid-row fr-grid-row--center">
            <div className="fr-col-12 fr-col-md-10 fr-col-lg-8">
              <div className="fr-modal__body">
                <div className="fr-modal__header">
                  <button aria-controls={modalId} title="Fermer" type="button" className="fr-btn--close fr-btn">
                    Fermer
                  </button>
                </div>
                <div className="fr-modal__content">
                  {confirmConfig && (
                    <>
                      <h1 id={`${modalId}-title`} className="fr-modal__title">
                        <span className="fr-icon-arrow-right-line fr-icon--lg fr-mr-1w" aria-hidden="true" />
                        {confirmConfig.title}
                      </h1>
                      <p dangerouslySetInnerHTML={{ __html: confirmConfig.description }} />
                    </>
                  )}
                </div>
                <div className="fr-modal__footer">
                  <ul className="fr-btns-group fr-btns-group--right fr-btns-group--inline-reverse fr-btns-group--inline-lg">
                    <li>
                      <button type="button" className="fr-btn" disabled={isPending} onClick={handleConfirm}>
                        {isPending ? "Enregistrement..." : (confirmConfig?.button ?? "Confirmer")}
                      </button>
                    </li>
                    <li>
                      <button type="button" className="fr-btn fr-btn--secondary" aria-controls={modalId}>
                        Annuler
                      </button>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </dialog>
    </>
  );
}
