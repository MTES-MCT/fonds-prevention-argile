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

  it("définit chaque étape et donne le nombre de demandeurs derrière la moyenne", () => {
    render(<DelaisMoyensParEtape users={[demandeurValide(4), demandeurValide(10)]} />);

    expect(ligne("Validation AMO")).toHaveTextContent("du choix de l'AMO à sa réponse");
    expect(ligne("Validation AMO")).toHaveTextContent("(2 demandeurs)");
    expect(ligne("Instruction éligibilité")).toHaveTextContent("à la décision de la DDT");
    expect(ligne("Diag.")).toHaveTextContent("de l'acceptation de l'éligibilité par la DDT");
  });

  it("affiche un tiret, et non 0 j, pour une étape sans aucun demandeur", () => {
    render(<DelaisMoyensParEtape users={[demandeurValide(4)]} />);

    expect(ligne("Devis")).toHaveTextContent("(aucun demandeur)");
    // Dépôt et instruction de l'éligibilité, diagnostic, devis, factures.
    expect(screen.getAllByText("—")).toHaveLength(5);
  });
});
