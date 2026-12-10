import type { ReactNode } from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { ResultVulnerabilite } from "./ResultVulnerabilite";
import { computeResultat } from "../../domain/services/categorisation.service";
import type { PartialVulnerabiliteReponses } from "../../domain/types/vulnerabilite-reponses.types";

// Le bouton PDF tire `@react-pdf/renderer`, dont le moteur de mise en page casse sous jsdom.
vi.mock("next/dynamic", () => ({ default: () => () => null }));
// Sous Vitest, un import de SVG est une chaîne : `next/image` y exige des dimensions.
vi.mock("next/image", () => ({ default: () => null }));

const ADRESSE = { label: "1 rue Test", communeNom: "Testville", coordonnees: null, clefBan: null, rnb: null };

function rendre(answers: PartialVulnerabiliteReponses, avis?: ReactNode) {
  return render(
    <ResultVulnerabilite answers={answers} result={computeResultat(answers)} onRestart={() => {}} avis={avis} />
  );
}

const ELIGIBLE: PartialVulnerabiliteReponses = {
  adresse: { ...ADRESSE, codeDepartement: "36", aleaRga: "fort" },
  divers: { mitoyennete: "pas_mitoyen" },
};

describe("ResultVulnerabilite — callout de synthèse", () => {
  it("annonce l'aléa et les points, en accent rouge dès qu'un point est critique", () => {
    const { container } = rendre({
      ...ELIGIBLE,
      eaux: { reseaux_enterres: "sous_fondations", gouttieres: "entretenues_evacuation_proche" },
      vegetation: { haies: "proches_denses" },
    });

    expect(container.querySelector(".fr-callout__text")).toHaveTextContent(
      "Votre maison est située en zone d'aléa fort. Nous avons identifié 2 points critiques et 1 point de vigilance."
    );
    const gras = Array.from(container.querySelectorAll(".fr-callout__text strong"), (el) => el.textContent);
    expect(gras).toEqual(["en zone d'aléa fort", "2 points critiques", "1 point de vigilance"]);
    expect(screen.getByRole("heading", { name: "Points critiques identifiés" })).toBeInTheDocument();
    expect(container.querySelector(".fr-callout--pink-tuile")).not.toBeNull();
  });

  it("reste en accent jaune avec un point critique en zone d'aléa faible", () => {
    const { container } = rendre({
      ...ELIGIBLE,
      adresse: { ...ADRESSE, codeDepartement: "36", aleaRga: "faible" },
      eaux: { reseaux_enterres: "sous_fondations" },
    });

    expect(screen.getByRole("heading", { name: "Points critiques identifiés" })).toBeInTheDocument();
    expect(container.querySelector(".fr-callout--yellow-moutarde")).not.toBeNull();
    expect(container.querySelector(".fr-callout--pink-tuile")).toBeNull();
  });

  it("passe en accent jaune sans point critique mais avec un point de vigilance", () => {
    const { container } = rendre({ ...ELIGIBLE, eaux: { gouttieres: "entretenues_evacuation_proche" } });

    expect(screen.getByRole("heading", { name: "Points de vigilance identifiés" })).toBeInTheDocument();
    expect(container.querySelector(".fr-callout--yellow-moutarde")).not.toBeNull();
  });

  it("passe en accent vert sans point critique ni de vigilance", () => {
    const { container } = rendre({ ...ELIGIBLE, eaux: { reseaux_enterres: "eloignes" } });

    expect(screen.getByRole("heading", { name: "Aucun point critique ni de vigilance" })).toBeInTheDocument();
    expect(container.querySelector(".fr-callout--green-emeraude")).not.toBeNull();
  });
});

describe("ResultVulnerabilite — renvoi vers le simulateur d'éligibilité", () => {
  const LIEN = "Vérifier mon éligibilité au Fonds Prévention Argile";

  it("s'affiche quand département, aléa fort et non-mitoyenneté sont réunis", () => {
    rendre(ELIGIBLE);

    expect(screen.getByRole("link", { name: LIEN })).toHaveAttribute("href", "/simulateur");
  });

  it.each([
    ["département non éligible", { ...ELIGIBLE, adresse: { ...ADRESSE, codeDepartement: "75", aleaRga: "fort" } }],
    ["aléa faible", { ...ELIGIBLE, adresse: { ...ADRESSE, codeDepartement: "36", aleaRga: "faible" } }],
    ["maison mitoyenne", { ...ELIGIBLE, divers: { mitoyennete: "mitoyen_voisin_travaux_prevention" } }],
  ] as [string, PartialVulnerabiliteReponses][])("est masqué : %s", (_cas, answers) => {
    rendre(answers);

    expect(screen.queryByRole("link", { name: LIEN })).toBeNull();
  });

  it("laisse l'avertissement « pas un diagnostic » visible même sans le renvoi, sans promettre de financement", () => {
    rendre({ ...ELIGIBLE, adresse: { ...ADRESSE, codeDepartement: "75", aleaRga: "fort" } });

    expect(screen.getByText(/pas un diagnostic/)).toBeInTheDocument();
    expect(screen.queryByText(/il peut financer/)).toBeNull();
  });

  it("annonce le financement du diagnostic quand le logement remplit les critères", () => {
    rendre(ELIGIBLE);

    expect(screen.getByText(/il peut financer en partie ce diagnostic/)).toBeInTheDocument();
  });
});

describe("ResultVulnerabilite — sections de fiches", () => {
  it("range les fiches sous critiques, vigilance puis à surveiller, et masque les sections vides", () => {
    rendre({
      ...ELIGIBLE,
      eaux: { pente_terrain: "ne_sais_pas", gouttieres: "entretenues_evacuation_proche" },
      vegetation: { vegetation_pied_facade: "presente" },
    });

    const titres = screen.getAllByRole("heading", {
      level: 2,
      name: /^Points (critiques|de vigilance|à surveiller)($| ·)/,
    });
    expect(titres.map((t) => t.textContent)).toEqual([
      "Points critiques",
      "Points de vigilance · 1 point identifié",
      "Points à surveiller · 1 point identifié",
    ]);

    const critiques = titres[0].closest("section")!;
    expect(within(critiques).getByText("Supprimer la végétation en pied de façade")).toBeInTheDocument();
    expect(within(critiques).queryByText("Entretenir les gouttières et éloigner leur évacuation")).toBeNull();
  });

  it("déplie les points critiques et replie les autres en accordéons fermés", () => {
    rendre({
      ...ELIGIBLE,
      eaux: { pente_terrain: "ne_sais_pas", gouttieres: "entretenues_evacuation_proche" },
      vegetation: { vegetation_pied_facade: "presente" },
    });

    expect(screen.queryByRole("button", { name: /^Points critiques/ })).toBeNull();
    for (const nom of [/^Points de vigilance/, /^Points à surveiller/]) {
      const bouton = screen.getByRole("button", { name: nom });
      expect(bouton).toHaveAttribute("aria-expanded", "false");
      const contenu = document.getElementById(bouton.getAttribute("aria-controls")!)!;
      expect(contenu).toHaveClass("fr-collapse");
    }
    expect(
      within(
        document.getElementById(
          screen.getByRole("button", { name: /^Points de vigilance/ }).getAttribute("aria-controls")!
        )!
      ).getByText("Entretenir les gouttières et éloigner leur évacuation")
    ).toBeInTheDocument();
  });

  it("replie aussi la vigilance quand aucun point n'est critique", () => {
    rendre({ ...ELIGIBLE, eaux: { gouttieres: "entretenues_evacuation_proche" } });

    expect(screen.getByRole("button", { name: /^Points de vigilance/ })).toHaveAttribute("aria-expanded", "false");
  });

  it("donne à chaque section son nombre de points et à chaque fiche le badge de sa catégorie", () => {
    rendre({
      ...ELIGIBLE,
      eaux: { gouttieres: "entretenues_evacuation_proche", reseaux_enterres: "sous_fondations" },
      vegetation: { vegetation_pied_facade: "presente" },
    });

    const critiques = screen.getByRole("heading", { level: 2, name: "Points critiques" }).closest("section")!;
    expect(within(critiques).getByText("2 points identifiés")).toBeInTheDocument();
    expect(within(critiques).getAllByText("Point critique")).toHaveLength(2);

    const vigilance = screen.getByRole("heading", { level: 2, name: /^Points de vigilance/ }).closest("section")!;
    expect(within(vigilance).getByText("· 1 point identifié")).toBeInTheDocument();
    expect(within(vigilance).getByText("Point de vigilance")).toBeInTheDocument();
  });

  it("n'affiche aucune section quand tout est en bonne pratique", () => {
    rendre({ ...ELIGIBLE, eaux: { reseaux_enterres: "eloignes" } });

    expect(screen.queryByRole("heading", { name: /^Points (critiques|de vigilance|à surveiller)/ })).toBeNull();
    expect(screen.getByText(/Aucun point critique, de vigilance ou à surveiller/)).toBeInTheDocument();
  });
});

describe("ResultVulnerabilite — professionnels à consulter", () => {
  const TITRE = "Vers quels professionnels vous tourner ?";

  it("présente les six catégories en tuiles, dans le callout « Comment réduire » placé après les fiches", () => {
    rendre({ ...ELIGIBLE, vegetation: { vegetation_pied_facade: "presente" } });

    const section = screen.getByRole("heading", { level: 3, name: TITRE }).closest("section")!;
    expect(
      within(section).getByRole("heading", { level: 2, name: "Comment réduire cette vulnérabilité ?" })
    ).toBeInTheDocument();
    expect(
      within(section).getByRole("link", { name: "Vérifier mon éligibilité au Fonds Prévention Argile" })
    ).toBeInTheDocument();
    const metiers = within(section).getAllByRole("heading", { level: 4 });
    expect(metiers.map((h) => h.textContent)).toEqual([
      "Expert technique",
      "Bureau d'études en géotechnique",
      "Bureau d'études structures",
      "Hydrologue, hydrogéologue",
      "Paysagiste",
      "Architecte",
    ]);
    expect(within(section).getAllByRole("listitem")).toHaveLength(6);
    expect(
      within(section).getByText(/Votre assureur peut vous recommander un expert compétent en RGA/)
    ).toBeInTheDocument();

    const titres = screen.getAllByRole("heading", { level: 2 }).map((t) => t.textContent);
    expect(titres.indexOf("Comment réduire cette vulnérabilité ?")).toBeGreaterThan(titres.indexOf("Points critiques"));
  });

  it.each([
    ["aucun point identifié", { ...ELIGIBLE, eaux: { reseaux_enterres: "eloignes" } }],
    [
      "logement hors critères du fonds",
      { ...ELIGIBLE, adresse: { ...ADRESSE, codeDepartement: "75", aleaRga: "fort" } },
    ],
  ] as [string, PartialVulnerabiliteReponses][])("reste affiché : %s", (_cas, answers) => {
    rendre(answers);

    expect(screen.getByRole("heading", { level: 3, name: TITRE })).toBeInTheDocument();
  });
});

describe("ResultVulnerabilite — fin de page", () => {
  it("replie la pédagogie RGA après le callout « Comment réduire »", () => {
    rendre({ ...ELIGIBLE, vegetation: { vegetation_pied_facade: "presente" } });

    const bouton = screen.getByRole("button", { name: "Comprendre les sources de vulnérabilité" });
    expect(bouton).toHaveAttribute("aria-expanded", "false");
    const titres = screen.getAllByRole("heading", { level: 2 }).map((t) => t.textContent);
    expect(titres.at(-1)).toBe("Comprendre les sources de vulnérabilité");
  });

  it("place l'avis sous les boutons, en dernier", () => {
    rendre(ELIGIBLE, <p>Questionnaire de satisfaction</p>);

    const avis = screen.getByText("Questionnaire de satisfaction");
    const recommencer = screen.getByRole("button", { name: "Recommencer le simulateur" });
    expect(recommencer.compareDocumentPosition(avis) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
