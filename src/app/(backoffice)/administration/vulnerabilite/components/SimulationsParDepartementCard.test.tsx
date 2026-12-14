import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SimulationsParDepartementCard } from "./SimulationsParDepartementCard";

const cellules = (nom: RegExp) =>
  within(screen.getByRole("rowheader", { name: nom }).closest("tr") as HTMLElement)
    .getAllByRole("cell")
    .map((c) => c.textContent);

const lignesDuCorps = () => within(screen.getAllByRole("rowgroup")[1]).getAllByRole("row");

describe("SimulationsParDepartementCard", () => {
  it("affiche le taux de chaque ligne, le total et la part hors départements pilotes", () => {
    render(
      <SimulationsParDepartementCard
        loading={false}
        departements={[
          { codeDepartement: "36", nomDepartement: "Indre", simulations: 30 },
          { codeDepartement: "75", nomDepartement: "Paris", simulations: 10 },
        ]}
      />
    );

    expect(lignesDuCorps().map((l) => l.textContent)).toEqual(["36 IndrePilote3075 %", "75 Paris1025 %"]);
    expect(cellules(/^Total \(2 départements\)/)).toEqual(["40", "100 %"]);
    expect(cellules(/^Hors des 11 départements pilotes/)).toEqual(["10", "25 %"]);
  });

  it("replie au-delà de vingt lignes sans changer le total", async () => {
    const departements = Array.from({ length: 25 }, (_, i) => ({
      codeDepartement: String(60 + i),
      nomDepartement: `Département ${60 + i}`,
      simulations: 2,
    }));
    render(<SimulationsParDepartementCard loading={false} departements={departements} />);

    expect(lignesDuCorps()).toHaveLength(20);
    expect(cellules(/^Total/)[0]).toBe("50");

    await userEvent.click(screen.getByRole("button", { name: "Afficher les 25 départements" }));

    expect(lignesDuCorps()).toHaveLength(25);
    expect(cellules(/^Total/)[0]).toBe("50");
  });

  it("signale l'absence de donnée", () => {
    render(<SimulationsParDepartementCard loading={false} departements={[]} />);

    expect(screen.getByText("Aucune donnée disponible.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
