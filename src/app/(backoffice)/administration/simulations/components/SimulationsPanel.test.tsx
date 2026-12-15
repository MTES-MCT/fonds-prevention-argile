import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import { getSimulationsEligibiliteStatsAction } from "@/features/backoffice/administration/simulations/actions/simulations-stats.actions";
import type { SimulationsEligibiliteStats } from "@/features/backoffice/administration/simulations/domain/simulations-stats.types";
import {
  getDepartementsDisponiblesAction,
  getMatomoSimulationsStatsAction,
} from "@/features/backoffice/administration/tableau-de-bord/actions/tableau-de-bord.actions";
import SimulationsPanel from "./SimulationsPanel";

vi.mock("@/features/backoffice/administration/simulations/actions/simulations-stats.actions", () => ({
  getSimulationsEligibiliteStatsAction: vi.fn(),
}));
vi.mock("@/features/backoffice/administration/tableau-de-bord/actions/tableau-de-bord.actions", () => ({
  getDepartementsDisponiblesAction: vi.fn(),
  getMatomoSimulationsStatsAction: vi.fn(),
}));
vi.mock("../../shared/components/AdminBreadcrumb", () => ({ AdminBreadcrumb: () => null }));
vi.mock("../../tableau-de-bord/FiltresTableauDeBord", () => ({ FiltresTableauDeBord: () => null }));
vi.mock("./EvolutionVerdictsCard", () => ({ EvolutionVerdictsCard: () => null }));

const lireStats = vi.mocked(getSimulationsEligibiliteStatsAction);
const lireMatomo = vi.mocked(getMatomoSimulationsStatsAction);

const STATS: SimulationsEligibiliteStats = {
  chiffres: {
    total: { valeur: 1200, variation: 10 },
    eligibles: { valeur: 300, variation: -5 },
    nonEligibles: 900,
    tauxEligibilite: 25,
    sansCompte: 1080,
  },
  motifs: [
    { raison: "zone_non_forte", label: "Hors zone d'aléa fort", nombre: 600, pourcentage: 67 },
    { raison: "revenus_trop_eleves", label: "Revenus au-dessus des plafonds", nombre: 300, pourcentage: 33 },
  ],
  etapesSortie: [
    { etape: "adresse", label: "Adresse du logement", nombre: 600, pourcentage: 67 },
    { etape: "revenus", label: "Revenus du foyer", nombre: 300, pourcentage: 33 },
  ],
  reponses: [
    {
      critereId: "trancheRevenu",
      label: "Tranche de revenus",
      total: 400,
      reponses: [{ reponse: "modeste", label: "Modeste", count: 400, pourcentage: 100 }],
    },
  ],
  departements: [
    {
      codeDepartement: "36",
      nomDepartement: "Indre",
      pilote: true,
      simulations: 500,
      eligibles: 200,
      tauxEligibilite: 40,
      premierMotif: "Hors zone d'aléa fort",
    },
  ],
  sansDepartement: 12,
  evolution: { granularite: "day", points: [] },
};

describe("SimulationsPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getDepartementsDisponiblesAction).mockResolvedValue({ success: true, data: [] });
    lireStats.mockResolvedValue({ success: true, data: STATS });
    lireMatomo.mockResolvedValue({
      success: true,
      data: { simulationsMatomo: { valeur: 1300, variation: null } },
    } as Awaited<ReturnType<typeof getMatomoSimulationsStatsAction>>);
  });

  it("affiche les chiffres clés, les motifs et le tableau par département", async () => {
    render(<SimulationsPanel />);

    expect(await screen.findByText("Simulations enregistrées")).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByText("1 200").length).toBeGreaterThan(0));
    expect(screen.getByText("25 %")).toBeInTheDocument();
    expect(screen.getByText("90 %")).toBeInTheDocument();

    const motifs = screen.getByRole("heading", { name: "Motifs d'inéligibilité" }).parentElement!;
    expect(within(motifs).getByText("Hors zone d'aléa fort")).toBeInTheDocument();
    expect(within(motifs).getByText("Revenus au-dessus des plafonds")).toBeInTheDocument();

    const ligne = screen.getByRole("row", { name: /Indre \(36\)/ });
    expect(within(ligne).getByText("40 %")).toBeInTheDocument();
    expect(screen.getByText(/12 simulations sans département connu/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Tranche de revenus" })).toBeInTheDocument();
  });

  it("rapproche la base et Matomo dans la carte de qualité", async () => {
    render(<SimulationsPanel />);

    const carte = screen.getByRole("heading", { name: "Qualité de la collecte" }).parentElement!;
    await waitFor(() => expect(within(carte).getByText("1 300")).toBeInTheDocument());
    expect(within(carte).getByText("1 200")).toBeInTheDocument();
  });

  it("Matomo en échec : « Indisponible », jamais zéro", async () => {
    lireMatomo.mockResolvedValue({ success: false, error: "timeout" });

    render(<SimulationsPanel />);

    const carte = screen.getByRole("heading", { name: "Qualité de la collecte" }).parentElement!;
    expect(await within(carte).findByText("Indisponible")).toBeInTheDocument();
  });

  it("Matomo sans valeur exploitable : « Indisponible » aussi", async () => {
    lireMatomo.mockResolvedValue({
      success: true,
      data: { simulationsMatomo: null },
    } as Awaited<ReturnType<typeof getMatomoSimulationsStatsAction>>);

    render(<SimulationsPanel />);

    const carte = screen.getByRole("heading", { name: "Qualité de la collecte" }).parentElement!;
    expect(await within(carte).findByText("Indisponible")).toBeInTheDocument();
  });

  it("affiche l'erreur de lecture sans inventer de chiffres", async () => {
    lireStats.mockResolvedValue({ success: false, error: "Permission insuffisante pour consulter les statistiques" });

    render(<SimulationsPanel />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Permission insuffisante");
    expect(screen.queryByRole("row", { name: /Indre/ })).not.toBeInTheDocument();
  });
});
