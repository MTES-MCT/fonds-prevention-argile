import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SimulationsParDepartementCard } from "./SimulationsParDepartementCard";

const total = () => screen.getByText(/^Total :/).textContent;

const lignesDuCorps = () => within(screen.getAllByRole("rowgroup")[1]).getAllByRole("row");

describe("SimulationsParDepartementCard", () => {
  it("affiche le taux de chaque ligne et, au-dessus du tableau, le total et la barre des départements pilotes", () => {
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
    expect(total()).toBe("Total : 40 simulations dans 2 départements");
    expect(screen.getByText("25 % des simulations viennent de départements hors des 11 pilotes")).toBeInTheDocument();
    expect(screen.getByText("11 départements pilotes : 75 % (30)")).toBeInTheDocument();
    expect(screen.getByText("Autres départements : 25 % (10)")).toBeInTheDocument();
    expect(screen.getByTestId("barre-repartition-pilotes").firstElementChild).toHaveStyle({ width: "75%" });
  });

  it("replie au-delà de vingt lignes sans changer le total", async () => {
    const departements = Array.from({ length: 25 }, (_, i) => ({
      codeDepartement: String(60 + i),
      nomDepartement: `Département ${60 + i}`,
      simulations: 2,
    }));
    render(<SimulationsParDepartementCard loading={false} departements={departements} />);

    expect(lignesDuCorps()).toHaveLength(20);
    expect(total()).toContain("50 simulations dans 25 départements");

    await userEvent.click(screen.getByRole("button", { name: "Afficher les 25 départements" }));

    expect(lignesDuCorps()).toHaveLength(25);
    expect(total()).toContain("50 simulations dans 25 départements");
  });

  it("signale l'absence de donnée", () => {
    render(<SimulationsParDepartementCard loading={false} departements={[]} />);

    expect(screen.getByText("Aucune donnée disponible.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
