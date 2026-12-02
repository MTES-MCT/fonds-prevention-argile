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

const secheresses = Array.from({ length: 7 }, (_, rang) => ({
  codeNor: rang === 0 ? null : `INTE000000${rang}A`,
  dateDebut: `20${20 - rang}-07-01`,
  datePublicationJo: `20${21 - rang}-07-10`,
}));

describe("RisqueArgile", () => {
  it("montre pour une commune la carte, le nombre de sécheresses et les cinq arrêtés les plus récents", () => {
    const risque: RisqueTerritoire = { centre: CENTRE, echelle: "commune", total: 7, secheresses };
    render(<RisqueArgile territoire={CHATEAUROUX} risque={risque} />);

    expect(screen.getByRole("heading", { level: 2, name: "Risque argile à Châteauroux" })).toBeInTheDocument();
    expect(screen.getByTestId("carte")).toHaveTextContent("commune");
    expect(screen.getByText(`7 ${content.risque.commune.plusieurs}`)).toBeInTheDocument();

    const lignes = screen.getAllByRole("row").slice(1);
    expect(lignes).toHaveLength(5);
    expect(lignes[0]).toHaveTextContent("01/07/2020");
    expect(lignes[0]).toHaveTextContent("10/07/2021");
    expect(screen.getByLabelText(content.risque.table.non_disponible)).toBeInTheDocument();
    expect(lignes[1]).toHaveTextContent("INTE0000001A");
    expect(screen.getByText(`5 ${content.risque.plus_recentes} 7`)).toBeInTheDocument();
  });

  it("montre pour un département le total d'épisodes, sans tableau", () => {
    const risque: RisqueTerritoire = { centre: CENTRE, echelle: "departement", total: 86, secheresses: [] };
    render(<RisqueArgile territoire={INDRE} risque={risque} />);

    expect(screen.getByRole("heading", { level: 2, name: "Risque argile dans l'Indre" })).toBeInTheDocument();
    expect(screen.getByText(`86 ${content.risque.departement.plusieurs}`)).toBeInTheDocument();
    expect(screen.getByText(content.risque.detail_par_commune)).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("dit qu'aucune sécheresse n'est classée plutôt que d'afficher zéro", () => {
    const risque: RisqueTerritoire = { centre: CENTRE, echelle: "commune", total: 0, secheresses: [] };
    render(<RisqueArgile territoire={CHATEAUROUX} risque={risque} />);

    expect(screen.getByText(content.risque.commune.aucune)).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
