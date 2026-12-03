import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import EvolutionSimulationsMensuelle from "./EvolutionSimulationsMensuelle";

vi.mock("@/shared/hooks/useDsfrChart", () => ({ useDsfrChart: () => true }));

const POINTS = [
  { mois: "2026-01", total: 608, eligibles: 156 },
  { mois: "2026-02", total: 2538, eligibles: 411 },
];

const attribut = (container: HTMLElement, nom: string) =>
  JSON.parse(container.querySelector("line-chart")?.getAttribute(nom) ?? "null");

describe("EvolutionSimulationsMensuelle", () => {
  it("trace les deux courbes sur le même axe des mois", () => {
    const { container } = render(<EvolutionSimulationsMensuelle points={POINTS} loading={false} />);

    expect(attribut(container, "name")).toEqual(["Visites avec un résultat", "Visites avec un résultat éligible"]);
    expect(attribut(container, "x")).toEqual([
      ["janv. 2026", "févr. 2026"],
      ["janv. 2026", "févr. 2026"],
    ]);
    expect(attribut(container, "y")).toEqual([
      [608, 2538],
      [156, 411],
    ]);
    expect(screen.getByText(/depuis janvier 2026, mois en cours exclu/)).toBeTruthy();
  });

  it("retire une courbe décochée", async () => {
    const { container } = render(<EvolutionSimulationsMensuelle points={POINTS} loading={false} />);

    await userEvent.click(screen.getByLabelText("Visites avec un résultat"));

    expect(attribut(container, "name")).toEqual(["Visites avec un résultat éligible"]);
    expect(attribut(container, "y")).toEqual([[156, 411]]);
  });

  it("le dit quand les deux courbes sont masquées", async () => {
    render(<EvolutionSimulationsMensuelle points={POINTS} loading={false} />);

    for (const c of screen.getAllByRole("checkbox")) await userEvent.click(c);

    expect(screen.getByText("Aucune courbe sélectionnée.")).toBeTruthy();
  });

  it("affiche un échec et propose de réessayer, sans courbe à zéro", async () => {
    const onReessayer = vi.fn();
    const { container } = render(
      <EvolutionSimulationsMensuelle points={null} loading={false} erreur onReessayer={onReessayer} />
    );

    expect(screen.getByRole("alert").textContent).toContain("n'a pas pu être chargée");
    expect(container.querySelector("line-chart")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(onReessayer).toHaveBeenCalledTimes(1);
  });

  it("distingue une série sans visite d'un échec", () => {
    const { container } = render(
      <EvolutionSimulationsMensuelle points={[{ mois: "2026-03", total: 0, eligibles: 0 }]} loading={false} />
    );

    expect(screen.getByText("Aucune visite avec un résultat sur les mois complets.")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(container.querySelector("line-chart")).toBeNull();
  });

  it("n'affiche que le chargement tant que la série n'est pas arrivée", () => {
    const { container } = render(<EvolutionSimulationsMensuelle points={null} loading />);

    expect(screen.getByText("Chargement...")).toBeTruthy();
    expect(container.querySelector("line-chart")).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
  });
});
