import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EvolutionDemandeurs } from "../EvolutionDemandeurs";

vi.mock("@/shared/hooks/useDsfrChart", () => ({ useDsfrChart: () => true }));

const evolution = {
  labels: ["nov. 2026", "déc. 2026 (en cours)"],
  series: [
    { nom: "Comptes créés", counts: [3, 4] },
    { nom: "Éligibilités acceptées", counts: [1, 0] },
    { nom: "Paiements du diagnostic acceptés", counts: [0, 2] },
  ],
  granularite: "mois" as const,
  dernierPasEnCours: true,
};

const nomsAffiches = (container: HTMLElement) =>
  JSON.parse(container.querySelector("line-chart")?.getAttribute("name") ?? "[]");

describe("EvolutionDemandeurs", () => {
  it("affiche les trois courbes par défaut", () => {
    const { container } = render(<EvolutionDemandeurs evolution={evolution} />);
    expect(screen.getAllByRole("checkbox").every((c) => (c as HTMLInputElement).checked)).toBe(true);
    expect(nomsAffiches(container)).toEqual([
      "Comptes créés",
      "Éligibilités acceptées",
      "Paiements du diagnostic acceptés",
    ]);
  });

  it("retire une courbe décochée et la remet au second clic", async () => {
    const { container } = render(<EvolutionDemandeurs evolution={evolution} />);
    await userEvent.click(screen.getByLabelText("Éligibilités acceptées"));
    expect(nomsAffiches(container)).toEqual(["Comptes créés", "Paiements du diagnostic acceptés"]);
    expect(JSON.parse(container.querySelector("line-chart")?.getAttribute("y") ?? "[]")).toEqual([
      [3, 4],
      [0, 2],
    ]);
    await userEvent.click(screen.getByLabelText("Éligibilités acceptées"));
    expect(nomsAffiches(container)).toHaveLength(3);
  });

  it("prévient que le dernier point est partiel", () => {
    render(<EvolutionDemandeurs evolution={evolution} />);
    expect(screen.getByText(/Le dernier point est le mois en cours : il est partiel/)).toBeTruthy();
  });

  it("le dit quand toutes les courbes sont masquées", async () => {
    render(<EvolutionDemandeurs evolution={evolution} />);
    for (const c of screen.getAllByRole("checkbox")) await userEvent.click(c);
    expect(screen.getByText("Aucune courbe sélectionnée.")).toBeTruthy();
  });
});
