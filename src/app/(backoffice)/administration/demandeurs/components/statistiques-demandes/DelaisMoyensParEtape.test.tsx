import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { DelaisMoyensParEtape } from "./DelaisMoyensParEtape";
import { StatutValidationAmo } from "@/shared/domain/value-objects/statut-validation-amo.enum";
import type { UserWithParcoursDetails } from "@/features/backoffice";

const jour = (n: number) => new Date(Date.UTC(2026, 0, 1 + n));

const demandeurValide = (joursDeReponse: number) =>
  ({
    user: { id: "u" },
    parcours: { id: "p", createdAt: jour(0) },
    amoValidation: {
      statut: StatutValidationAmo.LOGEMENT_ELIGIBLE,
      choisieAt: jour(0),
      valideeAt: jour(joursDeReponse),
    },
    dossiers: { eligibilite: null, diagnostic: null, devis: null, factures: null },
  }) as unknown as UserWithParcoursDetails;

const ligne = (libelle: string) => {
  const item = screen.getAllByRole("listitem").find((li) => within(li).queryByText(libelle));
  if (!item) throw new Error(`Définition absente : ${libelle}`);
  return item;
};

describe("DelaisMoyensParEtape", () => {
  it("n'affiche plus de total", () => {
    render(<DelaisMoyensParEtape users={[demandeurValide(4)]} />);

    expect(screen.queryByText("Total")).not.toBeInTheDocument();
  });

  it("définit chaque étape", () => {
    render(<DelaisMoyensParEtape users={[demandeurValide(4), demandeurValide(10)]} />);

    expect(ligne("Validation AMO")).toHaveTextContent("du choix de l'AMO à sa réponse");
    expect(ligne("Instruction éligibilité")).toHaveTextContent("à la décision de la DDT");
    expect(ligne("Diag.")).toHaveTextContent("de l'acceptation de l'éligibilité par la DDT");
  });

  it("affiche sous chaque délai le nombre de demandeurs qui ont terminé l'étape, et le dit", () => {
    render(<DelaisMoyensParEtape users={[demandeurValide(4), demandeurValide(10)]} />);

    // Choix AMO et Validation AMO : les deux demandeurs ont franchi les deux bornes.
    expect(screen.getAllByText((_, el) => el?.tagName === "P" && el.textContent === "2 demandeurs")).toHaveLength(2);
    expect(screen.getByText(/ceux qui ont terminé l'étape/)).toHaveTextContent("encore en cours d'étape n'y sont pas");
  });

  it("affiche un tiret, et non 0 j, pour une étape sans aucun demandeur", () => {
    render(<DelaisMoyensParEtape users={[demandeurValide(4)]} />);

    expect(screen.getAllByText("aucun demandeur")).toHaveLength(5);
    // Dépôt et instruction de l'éligibilité, diagnostic, devis, factures.
    expect(screen.getAllByText("—")).toHaveLength(5);
  });
});
