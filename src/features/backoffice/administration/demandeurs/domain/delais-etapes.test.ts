import { describe, it, expect } from "vitest";
import { calculerDelaisParEtape, ETAPES_DELAIS } from "./delais-etapes";
import { DSStatus } from "@/shared/domain/value-objects/ds-status.enum";
import { StatutValidationAmo } from "@/shared/domain/value-objects/statut-validation-amo.enum";
import { Step } from "@/shared/domain/value-objects/step.enum";
import type { UserWithParcoursDetails } from "./types/user-with-parcours.types";

const jour = (n: number) => new Date(Date.UTC(2026, 0, 1 + n));

interface Dossier {
  dsStatus?: DSStatus | null;
  submittedAt?: Date | null;
  processedAt?: Date | null;
}

interface Cas {
  creation?: Date;
  sansParcours?: boolean;
  validation?: { statut: StatutValidationAmo; choisieAt: Date; valideeAt?: Date | null };
  eligibilite?: Dossier;
  diagnostic?: Dossier;
  devis?: Dossier;
  factures?: Dossier;
}

const dossier = (d?: Dossier) =>
  d ? { dsStatus: d.dsStatus ?? null, submittedAt: d.submittedAt ?? null, processedAt: d.processedAt ?? null } : null;

function demandeur(cas: Cas): UserWithParcoursDetails {
  return {
    user: { id: "u" },
    parcours: cas.sansParcours ? null : { id: "p", createdAt: cas.creation ?? jour(0) },
    amoValidation: cas.validation ? { valideeAt: null, ...cas.validation } : null,
    dossiers: {
      eligibilite: dossier(cas.eligibilite),
      diagnostic: dossier(cas.diagnostic),
      devis: dossier(cas.devis),
      factures: dossier(cas.factures),
    },
  } as unknown as UserWithParcoursDetails;
}

function delais(...cas: Cas[]) {
  const resultat = calculerDelaisParEtape(cas.map(demandeur));
  return Object.fromEntries(resultat.map((d) => [d.id, d]));
}

const eligible = (choisieAt: Date, valideeAt: Date) => ({
  statut: StatutValidationAmo.LOGEMENT_ELIGIBLE,
  choisieAt,
  valideeAt,
});

describe("calculerDelaisParEtape", () => {
  it("rend les sept étapes dans l'ordre du parcours, sans total", () => {
    expect(calculerDelaisParEtape([]).map((d) => d.id)).toEqual([
      "choix-amo",
      "validation-amo",
      "depot-eligibilite",
      "instruction-eligibilite",
      "diagnostic",
      "devis",
      "factures",
    ]);
  });

  it("rend null, et non 0, pour une étape qu'aucun demandeur n'a franchie", () => {
    const d = delais({ validation: eligible(jour(2), jour(5)) });

    expect(d["devis"]).toMatchObject({ jours: null, effectif: 0 });
    expect(d["factures"]).toMatchObject({ jours: null, effectif: 0 });
  });

  it("découpe un parcours accompagné sans recouvrement entre les étapes", () => {
    const d = delais({
      validation: eligible(jour(2), jour(10)),
      eligibilite: { dsStatus: DSStatus.ACCEPTE, submittedAt: jour(40), processedAt: jour(55) },
      diagnostic: { submittedAt: jour(155) },
      devis: { submittedAt: jour(175) },
      factures: { submittedAt: jour(180) },
    });

    expect(d["choix-amo"].jours).toBe(2);
    expect(d["validation-amo"].jours).toBe(8);
    expect(d["depot-eligibilite"].jours).toBe(30);
    expect(d["instruction-eligibilite"].jours).toBe(15);
    expect(d["diagnostic"].jours).toBe(100);
    expect(d["devis"].jours).toBe(20);
    expect(d["factures"].jours).toBe(5);
  });

  it("compte le diagnostic depuis l'acceptation de l'éligibilité, pas depuis la validation de l'AMO", () => {
    const d = delais({
      validation: eligible(jour(0), jour(1)),
      eligibilite: { dsStatus: DSStatus.ACCEPTE, submittedAt: jour(31), processedAt: jour(51) },
      diagnostic: { submittedAt: jour(61) },
    });

    expect(d["diagnostic"].jours).toBe(10);
  });

  it("ouvre l'éligibilité au choix de l'autonomie pour un demandeur sans AMO", () => {
    const d = delais({
      validation: { statut: StatutValidationAmo.SANS_AMO, choisieAt: jour(3) },
      eligibilite: { submittedAt: jour(10) },
    });

    expect(d["depot-eligibilite"]).toMatchObject({ jours: 7, effectif: 1 });
    expect(d["validation-amo"].effectif).toBe(0);
  });

  it("ne compte pas de dépôt d'éligibilité tant que l'AMO n'a pas validé", () => {
    const d = delais(
      {
        validation: { statut: StatutValidationAmo.EN_ATTENTE, choisieAt: jour(1) },
        eligibilite: { submittedAt: jour(9) },
      },
      {
        validation: { statut: StatutValidationAmo.LOGEMENT_NON_ELIGIBLE, choisieAt: jour(1), valideeAt: jour(4) },
        eligibilite: { submittedAt: jour(9) },
      }
    );

    expect(d["depot-eligibilite"].effectif).toBe(0);
    expect(d["validation-amo"]).toMatchObject({ jours: 3, effectif: 1 });
  });

  it("compte l'instruction d'une éligibilité refusée, mais pas de délai de diagnostic derrière", () => {
    const d = delais({
      validation: eligible(jour(0), jour(1)),
      eligibilite: { dsStatus: DSStatus.REFUSE, submittedAt: jour(5), processedAt: jour(17) },
      diagnostic: { submittedAt: jour(30) },
    });

    expect(d["instruction-eligibilite"]).toMatchObject({ jours: 12, effectif: 1 });
    expect(d["diagnostic"].effectif).toBe(0);
  });

  it("fait la moyenne sur les seuls demandeurs qui ont les deux bornes", () => {
    const d = delais(
      { validation: eligible(jour(0), jour(4)) },
      { validation: eligible(jour(0), jour(10)) },
      { validation: { statut: StatutValidationAmo.EN_ATTENTE, choisieAt: jour(0) } },
      {}
    );

    expect(d["validation-amo"]).toMatchObject({ jours: 7, effectif: 2 });
    expect(d["choix-amo"].effectif).toBe(3);
  });

  it("ramène à 0 un délai négatif (date réécrite après coup)", () => {
    const d = delais({ validation: eligible(jour(5), jour(2)) });

    expect(d["validation-amo"].jours).toBe(0);
  });

  it("ignore un compte sans parcours", () => {
    const d = delais({ sansParcours: true, validation: eligible(jour(0), jour(4)) });

    expect(d["validation-amo"].effectif).toBe(0);
  });

  it("rattache chaque délai à l'étape du parcours pendant laquelle il court", () => {
    expect(calculerDelaisParEtape([]).map((d) => d.etapeParcours)).toEqual([
      Step.CHOIX_AMO,
      Step.CHOIX_AMO,
      Step.ELIGIBILITE,
      Step.ELIGIBILITE,
      Step.DIAGNOSTIC,
      Step.DEVIS,
      Step.FACTURES,
    ]);
  });

  it("donne à chaque étape un libellé et une définition", () => {
    for (const etape of ETAPES_DELAIS) {
      expect(etape.label).not.toBe("");
      expect(etape.definition).toMatch(/^(de |du )/);
    }
  });
});
