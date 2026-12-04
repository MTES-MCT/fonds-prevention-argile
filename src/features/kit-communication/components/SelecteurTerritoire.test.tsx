import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { SelecteurTerritoire } from "./SelecteurTerritoire";

const push = vi.hoisted(() => vi.fn());
const rechercherTerritoires = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("../services/recherche-territoires.service", () => ({
  LONGUEUR_MIN_RECHERCHE: 2,
  prechargerTerritoires: vi.fn(),
  rechercherTerritoires,
}));

const TEXTES = {
  placeholder: "Ex : commune, intercommunalité, code postal…",
  cta: "Accéder au kit",
  exemples_label: "Exemples :",
  exemples: [
    { nom: "Ludres", code: "54328" },
    { nom: "Domérat", code: "03101" },
  ],
  propositions_label: "Territoires proposés",
  recherche_en_cours: "Recherche en cours…",
  aucun_resultat: "Aucun territoire trouvé",
  indisponible: "La recherche est indisponible pour le moment.",
};

const LUDRES = { type: "commune", nom: "Ludres", code: "54328", codesPostaux: ["54710"], codesDepartement: ["54"] };
const GRAND_NANCY = { type: "epci", nom: "Métropole du Grand Nancy", code: "245400676", codesDepartement: ["54"] };
const MEURTHE_ET_MOSELLE = { type: "departement", nom: "Meurthe-et-Moselle", code: "54", codesDepartement: ["54"] };

/** Réponse de la recherche : les départements sans attendre, la liste complète ensuite. */
function trouver(complets: unknown[], departements: unknown[] = []) {
  return { departements, suite: Promise.resolve(complets) };
}

function afficher() {
  render(<SelecteurTerritoire id="territoire" label="Votre territoire" textes={TEXTES} />);
  return screen.getByRole("combobox", { name: "Votre territoire" });
}

describe("SelecteurTerritoire", () => {
  beforeEach(() => {
    push.mockClear();
    rechercherTerritoires.mockReset();
  });

  it("propose chaque territoire sur une ligne, sa nature entre parenthèses, sans titre de groupe", async () => {
    rechercherTerritoires.mockReturnValue(trouver([LUDRES, MEURTHE_ET_MOSELLE, GRAND_NANCY]));
    const user = userEvent.setup();
    const champ = afficher();

    await user.type(champ, "Lud");

    expect((await screen.findAllByRole("option")).map((option) => option.textContent)).toEqual([
      "Ludres (Commune - 54710)",
      "Meurthe-et-Moselle (Département)",
      "Métropole du Grand Nancy (EPCI)",
    ]);
    expect(screen.queryByRole("group")).not.toBeInTheDocument();
    expect(champ).toHaveAttribute("aria-expanded", "true");
  });

  it("parcourt la liste au clavier", async () => {
    rechercherTerritoires.mockReturnValue(trouver([LUDRES, MEURTHE_ET_MOSELLE, GRAND_NANCY]));
    const user = userEvent.setup();
    const champ = afficher();

    await user.type(champ, "Lud");
    await screen.findAllByRole("option");
    await user.keyboard("{ArrowDown}{ArrowDown}");

    const actif = screen.getByRole("option", { name: /Meurthe-et-Moselle/ });
    expect(actif).toHaveAttribute("aria-selected", "true");
    expect(champ).toHaveAttribute("aria-activedescendant", actif.id);
  });

  it("mène au kit quand on choisit une proposition, à la souris comme au clavier", async () => {
    rechercherTerritoires.mockReturnValue(trouver([LUDRES, GRAND_NANCY]));
    const user = userEvent.setup();
    const champ = afficher();

    await user.type(champ, "Lud");
    await user.click(await screen.findByRole("option", { name: /Ludres/ }));

    expect(champ).toHaveValue("Ludres (Commune - 54710)");
    expect(push).toHaveBeenLastCalledWith("/kit-de-communication/territoire/ludres-54328");

    await user.clear(champ);
    await user.type(champ, "Nan");
    await screen.findAllByRole("option");
    await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");

    expect(champ).toHaveValue("Métropole du Grand Nancy (EPCI)");
    expect(push).toHaveBeenLastCalledWith("/kit-de-communication/territoire/metropole-du-grand-nancy-245400676");
  });

  it("retient à la touche Entrée le territoire dont le nom est la saisie, même s'il n'est pas en tête", async () => {
    const nancy = {
      type: "commune",
      nom: "Nancy",
      code: "54395",
      codesPostaux: ["54000", "54100"],
      codesDepartement: ["54"],
    };
    const fleville = { ...LUDRES, nom: "Fléville-devant-Nancy", code: "54197" };
    rechercherTerritoires.mockReturnValue(trouver([fleville, nancy]));
    const user = userEvent.setup();
    const champ = afficher();

    await user.type(champ, "nancy");
    await screen.findAllByRole("option");
    await user.keyboard("{Enter}");

    expect(push).toHaveBeenLastCalledWith("/kit-de-communication/territoire/nancy-54395");
  });

  it("ouvre le même outil pour le territoire choisi quand il est affiché depuis une page d'outil", async () => {
    rechercherTerritoires.mockReturnValue(trouver([LUDRES]));
    const user = userEvent.setup();
    render(<SelecteurTerritoire id="territoire" label="Votre territoire" textes={TEXTES} outil="panneaupocket" />);

    await user.type(screen.getByRole("combobox", { name: "Votre territoire" }), "Lud");
    await user.click(await screen.findByRole("option", { name: /Ludres/ }));

    expect(push).toHaveBeenLastCalledWith("/kit-de-communication/territoire/ludres-54328/outils/panneaupocket");
  });

  it("referme la liste à la touche Échap, sans quitter la page", async () => {
    rechercherTerritoires.mockReturnValue(trouver([LUDRES]));
    const user = userEvent.setup();
    const champ = afficher();

    await user.type(champ, "Lud");
    await screen.findByRole("option");
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("option")).not.toBeInTheDocument();
    expect(champ).toHaveAttribute("aria-expanded", "false");
    expect(push).not.toHaveBeenCalled();
  });

  it("propose les départements sans attendre le référentiel, en annonçant la suite", async () => {
    rechercherTerritoires.mockReturnValue({ departements: [MEURTHE_ET_MOSELLE], suite: new Promise(() => {}) });
    const user = userEvent.setup();
    const champ = afficher();

    await user.type(champ, "Meur");

    expect(await screen.findByRole("option", { name: /Meurthe-et-Moselle/ })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: TEXTES.recherche_en_cours })).toHaveAttribute("aria-disabled", "true");

    await user.keyboard("{Enter}");
    expect(champ).toHaveValue("Meurthe-et-Moselle (Département)");
    expect(push).toHaveBeenCalledWith("/kit-de-communication/territoire/meurthe-et-moselle-54");
  });

  it("propose un département seul, sans annoncer de suite, pour un code de département", async () => {
    rechercherTerritoires.mockReturnValue({ departements: [MEURTHE_ET_MOSELLE] });
    const user = userEvent.setup();
    const champ = afficher();

    await user.type(champ, "54");

    expect(await screen.findAllByRole("option")).toHaveLength(1);
  });

  it("dit qu'aucun territoire ne correspond, ou que la recherche est en panne", async () => {
    // La promesse rejetée naît à l'appel : créée d'avance, Node la signalerait comme non traitée.
    rechercherTerritoires.mockReturnValueOnce(trouver([])).mockImplementationOnce(() => ({
      departements: [MEURTHE_ET_MOSELLE],
      suite: Promise.reject(new Error("Référentiel des territoires : 500")),
    }));
    const user = userEvent.setup();
    const champ = afficher();

    await user.type(champ, "zz");
    expect(await screen.findByRole("option", { name: TEXTES.aucun_resultat })).toHaveAttribute("aria-disabled", "true");

    await user.type(champ, "z");
    expect(await screen.findByRole("option", { name: TEXTES.indisponible })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /Meurthe-et-Moselle/ })).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("mène au kit générique quand le champ est vide, et au kit de la commune depuis un exemple", async () => {
    const onChoisi = vi.fn();
    const user = userEvent.setup();
    render(<SelecteurTerritoire id="territoire" label="Votre territoire" textes={TEXTES} onChoisi={onChoisi} />);

    await user.click(screen.getByRole("button", { name: "Accéder au kit" }));
    expect(push).toHaveBeenLastCalledWith("/kit-de-communication/territoire");

    await user.click(screen.getByRole("button", { name: "Domérat" }));
    expect(screen.getByRole("combobox")).toHaveValue("Domérat (Commune)");
    expect(push).toHaveBeenLastCalledWith("/kit-de-communication/territoire/domerat-03101");
    expect(onChoisi).toHaveBeenCalledTimes(2);
  });
});
