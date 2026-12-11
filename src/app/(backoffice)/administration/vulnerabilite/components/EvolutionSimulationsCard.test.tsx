import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { EvolutionSimulationsCard } from "./EvolutionSimulationsCard";
import type { EvolutionSimulations } from "@/features/backoffice/administration/vulnerabilite/domain/types/vulnerabilite-stats.types";

vi.mock("@/shared/hooks/useDsfrChart", () => ({ useDsfrChart: () => true }));

function rendre(evolution: EvolutionSimulations) {
  return render(<EvolutionSimulationsCard evolution={evolution} loading={false} />);
}

describe("EvolutionSimulationsCard", () => {
  it("annonce l'absence de simulation au lieu d'une ligne plate à zéro", () => {
    const { container } = rendre({
      granularite: "week",
      points: [
        { date: "2026-10-26", simulations: 0 },
        { date: "2026-11-02", simulations: 0 },
      ],
    });

    expect(screen.getByText("Aucune simulation sur la période.")).toBeInTheDocument();
    expect(container.querySelector("line-chart")).toBeNull();
  });

  it("annonce aussi l'absence de simulation, sans point à tracer", () => {
    rendre({ granularite: "month", points: [] });

    expect(screen.getByText("Aucune simulation sur la période.")).toBeInTheDocument();
  });

  it("trace le pas en cours et le signale comme partiel", () => {
    const { container } = rendre({
      granularite: "day",
      points: [
        { date: "2026-11-08", simulations: 3 },
        { date: "2026-11-09", simulations: 0, enCours: true },
      ],
    });

    expect(
      screen.getByText("Nombre de simulations réalisées par jour. Le dernier point, aujourd'hui, est partiel")
    ).toBeInTheDocument();
    const graphe = container.querySelector("line-chart");
    expect(graphe?.getAttribute("x")).toBe('[["08/11","09/11 (en cours)"]]');
    expect(graphe?.getAttribute("y")).toBe("[[3,0]]");
  });
});
