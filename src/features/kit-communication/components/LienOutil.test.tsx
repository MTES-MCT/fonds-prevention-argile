import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import content from "@/app/(main)/kit-de-communication/territoire/content/content.json";

import { OUTILS_LIVRES, urlOutilKit } from "../domain/kit-routes";
import { LienOutil } from "./LienOutil";

const INDRE = { type: "departement" as const, nom: "Indre", code: "36", codesDepartement: ["36"] };

describe("LienOutil", () => {
  it("ouvre la fiche Notion d'un outil non livré dans un nouvel onglet", () => {
    render(<LienOutil outil="affiche">Affiche</LienOutil>);

    const lien = screen.getByRole("link", { name: "Affiche" });
    expect(lien).toHaveAttribute("href", expect.stringContaining("notion.site/Affiche-"));
    expect(lien).toHaveAttribute("target", "_blank");
    expect(lien).toHaveAttribute("rel", "noopener noreferrer");
    expect(lien).toHaveAttribute("title", "Affiche – nouvelle fenêtre");
  });

  it("ouvre aussi dans un nouvel onglet le kit Notion, où mène un outil sans fiche", () => {
    render(<LienOutil outil="inconnu">Outil</LienOutil>);

    expect(screen.getByRole("link", { name: "Outil" })).toHaveAttribute("target", "_blank");
  });

  it("garde dans l'onglet la page d'un outil livré, et la marque comme courante dans un menu", () => {
    render(
      <LienOutil outil="panneaupocket" territoire={INDRE} courant>
        PanneauPocket
      </LienOutil>
    );

    const lien = screen.getByRole("link", { name: "PanneauPocket" });
    expect(lien).toHaveAttribute("href", urlOutilKit("panneaupocket", INDRE));
    expect(lien).not.toHaveAttribute("target");
    expect(lien).toHaveAttribute("aria-current", "page");
  });

  it("n'ouvre un nouvel onglet que pour les outils du catalogue qui ne sont pas livrés", () => {
    const outils = content.outils.categories.flatMap((categorie) => categorie.outils);
    render(
      <ul>
        {outils.map(({ id, title }) => (
          <li key={id}>
            <LienOutil outil={id}>{title}</LienOutil>
          </li>
        ))}
      </ul>
    );

    for (const { id, title } of outils) {
      const lien = screen.getByRole("link", { name: title });
      if (OUTILS_LIVRES.includes(id)) expect(lien).not.toHaveAttribute("target");
      else expect(lien).toHaveAttribute("target", "_blank");
    }
  });
});
