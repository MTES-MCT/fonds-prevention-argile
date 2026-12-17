import { beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { useSimulateurStore } from "../stores/simulateur.store";
import { SimulateurStep } from "../domain/value-objects/simulateur-step.enum";
import { enregistrerSimulationAnonymeAction } from "../actions/enregistrer-simulation-anonyme.actions";
import { SimulateurProvider } from "./shared/SimulateurContext";
import { SimulateurFormulaire } from "./SimulateurFormulaire";

const etape = vi.hoisted(() => ({ courante: "revenus" }));

vi.mock("../hooks/useSimulateurFormulaire", () => ({
  useSimulateurFormulaire: () => ({
    isLoading: false,
    currentStep: etape.courante,
    answers: {},
    checks: null,
    numeroEtape: 1,
    totalEtapes: 9,
    canGoBack: true,
    isEligible: false,
    start: vi.fn(),
    submitAnswer: vi.fn(),
    goBack: vi.fn(),
    reset: vi.fn(),
    commitToRGAStore: vi.fn(),
  }),
}));
vi.mock("./steps", () => ({
  StepIntro: () => null,
  StepTypeLogement: () => null,
  StepAdresse: () => null,
  StepCaracteristiques: () => null,
  StepEtatMaison: () => null,
  StepMitoyennete: () => null,
  StepIndemnisation: () => null,
  StepCatastrophesNaturelles: () => null,
  StepAssurance: () => null,
  StepProprietaire: () => null,
  StepRevenus: () => null,
}));
vi.mock("./results", () => ({ ResultEdition: () => null, ResultEligible: () => null, ResultNonEligible: () => null }));
vi.mock("@/features/avis/components/AvisEnDirect", () => ({ AvisEnDirect: () => null }));
vi.mock("@/shared/components/Matomo/useMatomo", () => ({ useMatomo: () => ({ trackEvent: vi.fn() }) }));
vi.mock("@/features/auth/client", () => ({ useAuth: () => ({ isAuthenticated: false }) }));
vi.mock("@/features/parcours/core/actions/parcours-simulateur-rga-migration.actions", () => ({
  migrateSimulationDataToDatabase: vi.fn(),
}));
vi.mock("../actions/encrypt-rga-data.actions", () => ({ encryptRGAData: vi.fn() }));
vi.mock("../actions/enregistrer-simulation-anonyme.actions", () => ({
  enregistrerSimulationAnonymeAction: vi.fn(() => Promise.resolve()),
}));

const enregistrer = vi.mocked(enregistrerSimulationAnonymeAction);

function poserLeStore(editMode: boolean) {
  useSimulateurStore.setState((state) => ({
    editMode,
    simulation: {
      ...state.simulation,
      answers: {
        logement: { type: "maison", code_departement: "36", zone_dexposition: "moyen", adresse: "94 Rue de Notz" },
      },
    },
  }));
}

function allerAuResultat(arbre: (enfant: React.ReactNode) => React.ReactElement = (enfant) => <>{enfant}</>) {
  etape.courante = SimulateurStep.REVENUS;
  const { rerender } = render(arbre(<SimulateurFormulaire />));
  etape.courante = SimulateurStep.RESULTAT;
  rerender(arbre(<SimulateurFormulaire />));
}

describe("SimulateurFormulaire, enregistrement anonyme du résultat", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.scrollTo = vi.fn();
    poserLeStore(false);
  });

  it("enregistre une fois la simulation à l'arrivée sur le résultat, sans l'adresse", () => {
    allerAuResultat();

    expect(enregistrer).toHaveBeenCalledTimes(1);
    expect(enregistrer.mock.calls[0][0]).toMatchObject({ codeDepartement: "36", zoneExposition: "moyen" });
    expect(JSON.stringify(enregistrer.mock.calls[0][0])).not.toContain("Notz");
  });

  it("n'enregistre rien quand la page est rechargée sur le résultat", () => {
    etape.courante = SimulateurStep.RESULTAT;
    render(<SimulateurFormulaire />);

    expect(enregistrer).not.toHaveBeenCalled();
  });

  it("n'enregistre rien depuis un écran de correction (mode édition)", () => {
    poserLeStore(true);
    allerAuResultat();

    expect(enregistrer).not.toHaveBeenCalled();
  });

  it("n'enregistre rien quand l'appelant fournit son propre enregistrement", () => {
    allerAuResultat((enfant) => <SimulateurProvider onSave={vi.fn()}>{enfant}</SimulateurProvider>);

    expect(enregistrer).not.toHaveBeenCalled();
  });

  it("n'enregistre rien dans le wizard des agents, qui rend son propre résultat", () => {
    allerAuResultat((enfant) => <SimulateurProvider customResultComponent={() => null}>{enfant}</SimulateurProvider>);

    expect(enregistrer).not.toHaveBeenCalled();
  });
});
