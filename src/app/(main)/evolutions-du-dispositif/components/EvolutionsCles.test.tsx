import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";

import accueil from "@/app/(main)/(home)/content/content.json";

import content from "../content/content.json";
import EvolutionsCles from "./EvolutionsCles";

const { travaux } = content.evolutions;
const tauxAccueil = accueil.montant_des_aides_section.table.rows;
const plafondsAccueil = accueil.montant_des_aides_section.plafonds_subventions.rows;

const pourcentage = (texte: string) => Number(/^(\d+)\s?%/.exec(texte)?.[1]);
const montant = (texte: string) => Number(texte.replace(/\D/g, ""));

// L'accueil fait foi : la page des nouveautés ne doit pas annoncer d'autres chiffres.
describe("chiffres alignés sur les tableaux de la page d'accueil", () => {
  it.each([
    ["Phase travaux", 0],
    ["Tous travaux", 1],
  ] as const)("taux « %s »", (ligneAccueil, indexGroupe) => {
    const ligne = tauxAccueil.find((l) => l.type === ligneAccueil);
    const valeurs = travaux.taux[indexGroupe].valeurs;

    expect([ligne?.tres_modeste, ligne?.modeste, ligne?.intermediaire].map((t) => pourcentage(t ?? ""))).toEqual([
      valeurs.tres_modeste.apres,
      valeurs.modeste.apres,
      valeurs.intermediaire.apres,
    ]);
  });

  it("plafonds de la maîtrise d'œuvre et de l'AMO administratif de la phase travaux", () => {
    const phaseTravaux = plafondsAccueil.filter((l) => l.phase === "Phase travaux");
    const maitriseOeuvre = phaseTravaux.find((l) => /ma[iî]tre d.(œ|oe)uvre/i.test(l.prestation));
    const amo = phaseTravaux.find((l) => l.prestation.includes("AMO administratif"));

    expect(travaux.plafonds.lignes.map((l) => l.apres)).toEqual([
      montant(maitriseOeuvre?.plafond ?? ""),
      montant(amo?.plafond ?? ""),
    ]);
  });
});

describe("EvolutionsCles", () => {
  it("présente l'aléa moyen comme nouvellement éligible et l'aléa faible comme non éligible", () => {
    render(<EvolutionsCles />);

    const moyen = screen.getByText("Aléa moyen").closest("li");
    expect(moyen).toHaveTextContent("Éligible");
    expect(moyen).toHaveTextContent("Nouveau");
    expect(screen.getByText("Aléa faible").closest("li")).toHaveTextContent("Non éligible");
  });

  it("ouvre avances et acomptes sur les deux phases", () => {
    render(<EvolutionsCles />);
    const section = within(screen.getByRole("region", { name: content.evolutions.avances.title }));

    for (const phase of ["Phase étude", "Phase travaux"]) {
      const carte = section.getByRole("heading", { level: 3, name: phase }).closest("li");
      expect(carte).toHaveTextContent("Avance");
      expect(carte).toHaveTextContent("Acompte");
    }
  });

  it("annonce l'ancien et le nouveau montant aux lecteurs d'écran", () => {
    render(<EvolutionsCles />);

    expect(screen.getAllByText("Avant :")).toHaveLength(8);
    expect(screen.getAllByText("Désormais :")).toHaveLength(8);
  });
});
