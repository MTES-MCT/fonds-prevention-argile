import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { SelecteurTerritoire } from "./SelecteurTerritoire";

const push = vi.hoisted(() => vi.fn());
const rechercherTerritoires = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("../adapters/recherche-territoires.adapter", () => ({ LONGUEUR_MIN_RECHERCHE: 2, rechercherTerritoires }));

const TEXTES = {
  placeholder: "Ex : commune, intercommunalité, code postal…",
  cta: "Accéder au kit",
  exemples_label: "Exemples :",
  exemples: [
    { nom: "Ludres", code: "54328" },
    { nom: "Domérat", code: "03101" },
  ],
  propositions_label: "Territoires proposés",
  aucun_resultat: "Aucun territoire trouvé",
  indisponible: "La recherche est indisponible pour le moment.",
};

const LUDRES = { type: "commune", nom: "Ludres", code: "54328", codePostal: "54710", codesDepartement: ["54"] };
const GRAND_NANCY = { type: "epci", nom: "Métropole du Grand Nancy", code: "245400676", codesDepartement: ["54"] };

function afficher() {
  render(<SelecteurTerritoire id="territoire" label="Votre territoire" textes={TEXTES} />);
  return screen.getByRole("combobox", { name: "Votre territoire" });
}

describe("SelecteurTerritoire", () => {
  beforeEach(() => {
    push.mockClear();
    rechercherTerritoires.mockReset();
  });

  it("propose les communes et intercommunalités qui correspondent à la saisie", async () => {
    rechercherTerritoires.mockResolvedValue([LUDRES, GRAND_NANCY]);
    const user = userEvent.setup();
    const champ = afficher();

    await user.type(champ, "Lud");

    const propositions = await screen.findAllByRole("option");
    expect(propositions.map((proposition) => proposition.textContent)).toEqual([
      "Ludres54710 · Meurthe-et-Moselle",
      "Métropole du Grand NancyIntercommunalité · Meurthe-et-Moselle",
    ]);
    expect(champ).toHaveAttribute("aria-expanded", "true");
  });

  it("mène au kit quand on choisit une proposition, à la souris comme au clavier", async () => {
    rechercherTerritoires.mockResolvedValue([LUDRES, GRAND_NANCY]);
    const user = userEvent.setup();
    const champ = afficher();

    await user.type(champ, "Lud");
    await user.click(await screen.findByRole("option", { name: /Ludres/ }));

    expect(champ).toHaveValue("Ludres (54710)");
    expect(push).toHaveBeenLastCalledWith("/kit");

    await user.clear(champ);
    await user.type(champ, "Nan");
    await screen.findAllByRole("option");
    await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");

    expect(champ).toHaveValue("Métropole du Grand Nancy");
    expect(push).toHaveBeenCalledTimes(2);
  });

  it("referme la liste à la touche Échap, sans quitter la page", async () => {
    rechercherTerritoires.mockResolvedValue([LUDRES]);
    const user = userEvent.setup();
    const champ = afficher();

    await user.type(champ, "Lud");
    await screen.findByRole("option");
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("option")).not.toBeInTheDocument();
    expect(champ).toHaveAttribute("aria-expanded", "false");
    expect(push).not.toHaveBeenCalled();
  });

  it("dit qu'aucun territoire ne correspond, ou que la recherche est en panne", async () => {
    rechercherTerritoires.mockResolvedValueOnce([]).mockRejectedValueOnce(new Error("API Géo : 500"));
    const user = userEvent.setup();
    const champ = afficher();

    await user.type(champ, "zz");
    expect(await screen.findByRole("option", { name: TEXTES.aucun_resultat })).toHaveAttribute("aria-disabled", "true");

    await user.type(champ, "z");
    expect(await screen.findByRole("option", { name: TEXTES.indisponible })).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("mène au kit depuis un exemple, et depuis le bouton quand le champ est vide", async () => {
    const user = userEvent.setup();
    const champ = afficher();

    await user.click(screen.getByRole("button", { name: "Accéder au kit" }));
    expect(push).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Domérat" }));
    expect(champ).toHaveValue("Domérat");
    expect(push).toHaveBeenCalledTimes(2);
    expect(push).toHaveBeenLastCalledWith("/kit");
  });
});
