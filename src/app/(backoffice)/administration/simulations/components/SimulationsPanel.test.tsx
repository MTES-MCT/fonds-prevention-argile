import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import {
  getSimulationsEligibiliteStatsAction,
  getSimulationsParCommuneAction,
} from "@/features/backoffice/administration/simulations/actions/simulations-stats.actions";
import type { SimulationsEligibiliteStats } from "@/features/backoffice/administration/simulations/domain/simulations-stats.types";
import {
  getDepartementsDisponiblesAction,
  getMatomoSimulationsStatsAction,
} from "@/features/backoffice/administration/tableau-de-bord/actions/tableau-de-bord.actions";
import SimulationsPanel from "./SimulationsPanel";

vi.mock("@/features/backoffice/administration/simulations/actions/simulations-stats.actions", () => ({
  getSimulationsEligibiliteStatsAction: vi.fn(),
  getSimulationsParCommuneAction: vi.fn(),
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
const lireCommunes = vi.mocked(getSimulationsParCommuneAction);

const STATS: SimulationsEligibiliteStats = {
  chiffres: {
    total: { valeur: 1200, variation: 10 },
    eligibles: { valeur: 300, variation: -5 },
    nonEligibles: 900,
    tauxEligibilite: 25,
    sansCompte: 1080,
  },
  motifs: [
    {
      raison: "zone_non_forte",
      label: "Hors zone d'aléa fort",
      nombre: 600,
      pourcentage: 67,
      details: [
        {
          titre: "Zone d'aléa de l'adresse",
          lignes: [
            { cle: "moyen", label: "Aléa moyen", nombre: 450, pourcentage: 75 },
            { cle: "faible", label: "Aléa faible", nombre: 150, pourcentage: 25, precision: "dont 3 en aléa fort" },
          ],
        },
      ],
    },
    {
      raison: "revenus_trop_eleves",
      label: "Revenus au-dessus des plafonds",
      nombre: 300,
      pourcentage: 33,
      details: [],
    },
  ],
  etapesSortie: [
    {
      etape: "adresse",
      label: "Adresse du logement",
      nombre: 600,
      pourcentage: 67,
      arrivees: 1200,
      tauxElimination: 50,
    },
    {
      etape: "revenus",
      label: "Revenus du foyer",
      nombre: 300,
      pourcentage: 33,
      arrivees: 600,
      tauxElimination: 12.5,
    },
  ],
  cumulsAdresse: {
    total: 590,
    unSeulCritere: 472,
    lignes: [
      { cle: "zone", label: "Zone d'aléa seule", nombre: 472, pourcentage: 80 },
      { cle: "departement+zone", label: "Département et zone d'aléa", nombre: 118, pourcentage: 20 },
    ],
    indetermines: 10,
  },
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
  collecteDepuis: "2026-12-10T12:00:00.000Z",
};

describe("SimulationsPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getDepartementsDisponiblesAction).mockResolvedValue({ success: true, data: [] });
    lireStats.mockResolvedValue({ success: true, data: STATS });
    lireCommunes.mockResolvedValue({
      success: true,
      data: {
        communes: [
          {
            codeCommune: "36044",
            nomCommune: "Châteauroux",
            codeDepartement: "36",
            simulations: 10,
            eligibles: 4,
            tauxEligibilite: 40,
            premierMotif: "Hors zone d'aléa fort",
          },
        ],
        sansCommune: 3,
      },
    });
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

  it("détaille un motif, les critères cumulés à l'adresse et l'élimination par question", async () => {
    render(<SimulationsPanel />);

    const motifs = (await screen.findByRole("heading", { name: "Motifs d'inéligibilité" })).parentElement!;
    await waitFor(() => expect(within(motifs).getByText("Voir le détail")).toBeInTheDocument());
    expect(within(motifs).getByText("Zone d'aléa de l'adresse")).toBeInTheDocument();
    expect(within(motifs).getByText("Aléa moyen")).toBeInTheDocument();
    expect(within(motifs).getByText(/dont 3 en aléa fort/)).toBeInTheDocument();
    // Un motif sans détail n'a rien à déplier.
    expect(within(motifs).getAllByText("Voir le détail")).toHaveLength(1);

    const cumuls = screen.getByRole("heading", { name: "Critères cumulés à l'adresse" }).parentElement!;
    expect(within(cumuls).getByText(/472 \(80 %\) ne le sont que par un seul/)).toBeInTheDocument();
    expect(within(cumuls).getByText("Département et zone d'aléa")).toBeInTheDocument();
    expect(within(cumuls).getByText(/10 simulations sans département ou sans zone connus/)).toBeInTheDocument();

    const revenus = screen.getByRole("row", { name: /Revenus du foyer/ });
    expect(within(revenus).getByText("600")).toBeInTheDocument();
    expect(within(revenus).getByText("12,5 %")).toBeInTheDocument();
    expect(within(revenus).getByText("33 %")).toBeInTheDocument();
  });

  it("dit d'où viennent les chiffres et depuis quand la base est alimentée", async () => {
    render(<SimulationsPanel />);

    const origine = screen.getByRole("heading", { name: "D'où viennent les chiffres" }).parentElement!;
    expect(await within(origine).findByText(/enregistrée depuis le 10 décembre 2026/)).toBeInTheDocument();
    expect(within(origine).getByText("Base de données")).toBeInTheDocument();
    expect(within(origine).getByText("Matomo")).toBeInTheDocument();
    expect(screen.queryByText("Aucune simulation enregistrée pour l'instant")).not.toBeInTheDocument();
  });

  it("base vide : annonce que les statistiques viendront avec les simulations", async () => {
    lireStats.mockResolvedValue({
      success: true,
      data: {
        ...STATS,
        chiffres: { ...STATS.chiffres, total: { valeur: 0, variation: null } },
        collecteDepuis: null,
      },
    });

    render(<SimulationsPanel />);

    expect(await screen.findByText("Aucune simulation enregistrée pour l'instant")).toBeInTheDocument();
    expect(screen.getByText(/se rempliront au fil des simulations/)).toBeInTheDocument();
  });

  it("base alimentée mais période vide : le dit sans annoncer une base vide", async () => {
    lireStats.mockResolvedValue({
      success: true,
      data: { ...STATS, chiffres: { ...STATS.chiffres, total: { valeur: 0, variation: null } } },
    });

    render(<SimulationsPanel />);

    expect(await screen.findByText(/Aucune simulation enregistrée sur cette période/)).toBeInTheDocument();
    expect(screen.queryByText("Aucune simulation enregistrée pour l'instant")).not.toBeInTheDocument();
  });

  it("sans le droit : ni tableau par commune, ni appel à son action", async () => {
    render(<SimulationsPanel />);

    await screen.findByText("Simulations enregistrées");
    expect(screen.queryByRole("heading", { name: /Simulations par commune/ })).not.toBeInTheDocument();
    expect(lireCommunes).not.toHaveBeenCalled();
  });

  it("administrateur : affiche le tableau par commune et les simulations sans commune", async () => {
    render(<SimulationsPanel peutVoirCommunes />);

    const ligne = await screen.findByRole("row", { name: /Châteauroux \(36\)/ });
    expect(within(ligne).getByText("40 %")).toBeInTheDocument();
    expect(within(ligne).getByText("Hors zone d'aléa fort")).toBeInTheDocument();
    expect(screen.getByText(/3 simulations sans commune/)).toBeInTheDocument();
  });

  it("administrateur : une lecture refusée s'affiche à la place du tableau", async () => {
    lireCommunes.mockResolvedValue({ success: false, error: "Le détail par commune est réservé aux administrateurs" });

    render(<SimulationsPanel peutVoirCommunes />);

    expect(await screen.findByText("Le détail par commune est réservé aux administrateurs")).toBeInTheDocument();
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
