import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ChampSuggestions } from "./ChampSuggestions";

const SUGGESTIONS = [
  { cle: "a", libelle: "Indre (Département)" },
  { cle: "b", libelle: "Indre-et-Loire (Département)" },
];

function afficher(props: Partial<Parameters<typeof ChampSuggestions>[0]> = {}) {
  const actions = { onSaisie: vi.fn(), onChoix: vi.fn(), onFermeture: vi.fn() };
  render(
    <form aria-label="Recherche" onSubmit={(event) => event.preventDefault()}>
      <label htmlFor="champ">Territoire</label>
      <ChampSuggestions
        id="champ"
        valeur="ind"
        suggestions={SUGGESTIONS}
        ouverte
        libelleListe="Territoires proposés"
        {...actions}
        {...props}
      />
    </form>
  );
  return { ...actions, champ: screen.getByRole("combobox", { name: "Territoire" }) };
}

describe("ChampSuggestions", () => {
  it("choisit au clavier la suggestion active, sans dépasser les bornes de la liste", async () => {
    const user = userEvent.setup();
    const { champ, onChoix } = afficher();

    await user.click(champ);
    await user.keyboard("{ArrowUp}{ArrowDown}{ArrowDown}{ArrowDown}");

    const derniere = screen.getByRole("option", { name: "Indre-et-Loire (Département)" });
    expect(derniere).toHaveAttribute("aria-selected", "true");
    expect(champ).toHaveAttribute("aria-activedescendant", derniere.id);

    await user.keyboard("{Enter}");
    expect(onChoix).toHaveBeenCalledWith("b");
  });

  it("laisse la touche Entrée au formulaire tant qu'aucune suggestion n'est active", async () => {
    const user = userEvent.setup();
    const { champ, onChoix } = afficher();

    await user.click(champ);
    await user.keyboard("{Enter}");

    expect(onChoix).not.toHaveBeenCalled();
  });

  it("choisit à la souris, transmet la saisie et se referme à la touche Échap", async () => {
    const user = userEvent.setup();
    const { champ, onChoix, onSaisie, onFermeture } = afficher();

    await user.click(screen.getByRole("option", { name: "Indre (Département)" }));
    expect(onChoix).toHaveBeenCalledWith("a");

    await user.type(champ, "r");
    expect(onSaisie).toHaveBeenCalledWith("indr");

    await user.keyboard("{Escape}");
    expect(onFermeture).toHaveBeenCalled();
  });

  it("affiche une ligne d'état qu'on ne peut pas choisir, et rien quand la liste est fermée", () => {
    const { champ } = afficher({ suggestions: [], message: "Aucun résultat" });

    expect(screen.getByRole("option", { name: "Aucun résultat" })).toHaveAttribute("aria-disabled", "true");
    expect(champ).toHaveAttribute("aria-expanded", "true");
  });

  it("masque la liste et ne retient aucune suggestion quand elle est fermée", () => {
    const { champ } = afficher({ ouverte: false });

    expect(screen.queryByRole("option")).not.toBeInTheDocument();
    expect(champ).toHaveAttribute("aria-expanded", "false");
    expect(champ).not.toHaveAttribute("aria-activedescendant");
  });
});
