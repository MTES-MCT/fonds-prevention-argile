import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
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
  groupes: { departements: "Départements", autres: "Communes et intercommunalités" },
  recherche_en_cours: "Recherche en cours…",
  aucun_resultat: "Aucun territoire trouvé",
  indisponible: "La recherche est indisponible pour le moment.",
};

const LUDRES = { type: "commune", nom: "Ludres", code: "54328", codePostal: "54710", codesDepartement: ["54"] };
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

  it("range en deux groupes une liste qui mêle départements et communes ou intercommunalités", async () => {
    rechercherTerritoires.mockReturnValue(trouver([LUDRES, MEURTHE_ET_MOSELLE, GRAND_NANCY]));
    const user = userEvent.setup();
    const champ = afficher();

    await user.type(champ, "Lud");

    const groupes = await screen.findAllByRole("group");
    expect(groupes.map((groupe) => groupe.getAttribute("aria-labelledby"))).toEqual([
      "territoire-propositions-departements",
      "territoire-propositions-autres",
    ]);
    expect(within(groupes[0]).getByText(TEXTES.groupes.departements)).toBeInTheDocument();
    expect(
      within(groupes[0])
        .getAllByRole("option")
        .map((option) => option.textContent)
    ).toEqual(["Meurthe-et-MoselleDépartement · 54"]);
    expect(within(groupes[1]).getByText(TEXTES.groupes.autres)).toBeInTheDocument();
    expect(
      within(groupes[1])
        .getAllByRole("option")
        .map((option) => option.textContent)
    ).toEqual(["Ludres54710 · Meurthe-et-Moselle", "Métropole du Grand NancyIntercommunalité · Meurthe-et-Moselle"]);
    expect(champ).toHaveAttribute("aria-expanded", "true");
  });

  it("parcourt au clavier les groupes dans l'ordre affiché", async () => {
    rechercherTerritoires.mockReturnValue(trouver([LUDRES, MEURTHE_ET_MOSELLE, GRAND_NANCY]));
    const user = userEvent.setup();
    const champ = afficher();

    await user.type(champ, "Lud");
    await screen.findAllByRole("group");
    await user.keyboard("{ArrowDown}{ArrowDown}");

    expect(screen.getByRole("option", { name: /Ludres/ })).toHaveAttribute("aria-selected", "true");
    expect(champ).toHaveAttribute("aria-activedescendant", screen.getByRole("option", { name: /Ludres/ }).id);
  });

  it("garde une liste simple, sans titre, quand toutes les propositions sont de même nature", async () => {
    rechercherTerritoires.mockReturnValue(trouver([LUDRES, GRAND_NANCY]));
    const user = userEvent.setup();

    await user.type(afficher(), "Lud");

    expect(await screen.findAllByRole("option")).toHaveLength(2);
    expect(screen.queryByRole("group")).not.toBeInTheDocument();
    expect(screen.queryByText(TEXTES.groupes.autres)).not.toBeInTheDocument();
  });

  it("mène au kit quand on choisit une proposition, à la souris comme au clavier", async () => {
    rechercherTerritoires.mockReturnValue(trouver([LUDRES, GRAND_NANCY]));
    const user = userEvent.setup();
    const champ = afficher();

    await user.type(champ, "Lud");
    await user.click(await screen.findByRole("option", { name: /Ludres/ }));

    expect(champ).toHaveValue("Ludres (54710)");
    expect(push).toHaveBeenLastCalledWith("/kit-de-communication/territoire/ludres-54328");

    await user.clear(champ);
    await user.type(champ, "Nan");
    await screen.findAllByRole("option");
    await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");

    expect(champ).toHaveValue("Métropole du Grand Nancy");
    expect(push).toHaveBeenLastCalledWith("/kit-de-communication/territoire/metropole-du-grand-nancy-245400676");
  });

  it("retient à la touche Entrée le territoire dont le nom est la saisie, même s'il n'est pas en tête", async () => {
    const nancy = { type: "commune", nom: "Nancy", code: "54395", codePostal: "54000", codesDepartement: ["54"] };
    const fleville = { ...LUDRES, nom: "Fléville-devant-Nancy", code: "54197" };
    rechercherTerritoires.mockReturnValue(trouver([fleville, nancy]));
    const user = userEvent.setup();
    const champ = afficher();

    await user.type(champ, "nancy");
    await screen.findAllByRole("option");
    await user.keyboard("{Enter}");

    expect(push).toHaveBeenLastCalledWith("/kit-de-communication/territoire/nancy-54395");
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
    expect(champ).toHaveValue("Meurthe-et-Moselle (54)");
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
    expect(screen.getByRole("combobox")).toHaveValue("Domérat");
    expect(push).toHaveBeenLastCalledWith("/kit-de-communication/territoire/domerat-03101");
    expect(onChoisi).toHaveBeenCalledTimes(2);
  });
});
