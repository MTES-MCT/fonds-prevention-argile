import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import content from "@/app/(main)/kit-de-communication/territoire/content/content.json";

import type { RisqueTerritoire } from "../domain/risque-territoire";
import type { TerritoireKit } from "../domain/territoire";
import { RisqueArgile } from "./RisqueArgile";

vi.mock("./CarteRisque", () => ({
  CarteRisque: ({ echelle }: { echelle: string }) => <div data-testid="carte">{echelle}</div>,
}));

const CENTRE = { lat: 46.8, lon: 1.69 };
const CHATEAUROUX: TerritoireKit = { type: "commune", nom: "Châteauroux", code: "36044", codesDepartement: ["36"] };
const INDRE: TerritoireKit = { type: "departement", nom: "Indre", code: "36", codesDepartement: ["36"] };

const ligne = (decision: "reconnue" | "non_reconnue", dateDebut: string) => ({
  decision,
  codeNor: decision === "reconnue" ? "INTE0000000A" : null,
  dateDebut,
  dateFin: dateDebut,
  datePublicationJo: dateDebut,
  motif: decision === "reconnue" ? null : "Sécheresse non caractérisée",
});

describe("RisqueArgile", () => {
  it("reprend pour une commune le tableau de sa page habitants, demandes non reconnues comprises", () => {
    const historique = [
      ligne("non_reconnue", "2022-07-01"),
      ligne("reconnue", "2019-07-01"),
      ligne("reconnue", "2011-04-01"),
    ];
    const risque: RisqueTerritoire = { centre: CENTRE, echelle: "commune", total: 2, historique };
    render(<RisqueArgile territoire={CHATEAUROUX} risque={risque} />);

    expect(screen.getByRole("heading", { level: 2, name: "Risque argile à Châteauroux" })).toBeInTheDocument();
    expect(screen.getByTestId("carte")).toHaveTextContent("commune");
    expect(screen.getByText("2 sécheresses classées en catastrophe naturelle dans ma commune")).toBeInTheDocument();
    expect(screen.getByText(/1 demande de reconnaissance non accordée/)).toBeInTheDocument();

    const lignes = screen.getAllByRole("row").slice(1);
    expect(lignes).toHaveLength(3);
    expect(lignes[0]).toHaveTextContent("Non reconnue");
    expect(lignes[0]).toHaveTextContent("Sécheresse non caractérisée");
    expect(lignes[1]).toHaveTextContent("Reconnue");
    expect(lignes[1]).toHaveTextContent("INTE0000000A");
    expect(screen.getAllByRole("columnheader").map((colonne) => colonne.textContent)).toEqual([
      "Décision",
      "Période de sécheresse",
      "Journal officiel du",
      "Code NOR",
    ]);
  });

  it("montre pour un département le total d'épisodes, sans tableau", () => {
    const risque: RisqueTerritoire = { centre: CENTRE, echelle: "departement", total: 86, historique: [] };
    render(<RisqueArgile territoire={INDRE} risque={risque} />);

    expect(screen.getByRole("heading", { level: 2, name: "Risque argile dans l'Indre" })).toBeInTheDocument();
    expect(screen.getByText(`86 ${content.risque.departement.plusieurs}`)).toBeInTheDocument();
    expect(screen.getByText(content.risque.detail_par_commune)).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("dit qu'aucune sécheresse n'est classée pour une commune sans aucune décision", () => {
    const risque: RisqueTerritoire = { centre: CENTRE, echelle: "commune", total: 0, historique: [] };
    render(<RisqueArgile territoire={CHATEAUROUX} risque={risque} />);

    expect(screen.getByText(content.risque.commune.aucune)).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("dit qu'aucune sécheresse n'est classée pour un département à zéro, sans renvoyer au détail par commune", () => {
    const risque: RisqueTerritoire = { centre: CENTRE, echelle: "departement", total: 0, historique: [] };
    render(<RisqueArgile territoire={INDRE} risque={risque} />);

    expect(screen.getByText(content.risque.departement.aucune)).toBeInTheDocument();
    expect(screen.queryByText(content.risque.detail_par_commune)).not.toBeInTheDocument();
  });
});
