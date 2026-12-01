import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { SelecteurTerritoire } from "./SelecteurTerritoire";

const push = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const TEXTES = {
  placeholder: "Ex : Commune, EPCI, CP...",
  cta: "Accéder au kit",
  exemples_label: "Exemples :",
  exemples: ["Ludres", "Domérat"],
};

describe("SelecteurTerritoire", () => {
  beforeEach(() => {
    push.mockClear();
  });

  it("rattache le libellé au champ de saisie", () => {
    render(<SelecteurTerritoire id="territoire" label="Votre territoire" textes={TEXTES} />);

    expect(screen.getByLabelText("Votre territoire")).toHaveAttribute("placeholder", TEXTES.placeholder);
  });

  it("recopie un exemple dans le champ, sans quitter la page", async () => {
    const user = userEvent.setup();
    render(<SelecteurTerritoire id="territoire" label="Votre territoire" textes={TEXTES} />);

    await user.click(screen.getByRole("button", { name: "Domérat" }));

    expect(screen.getByLabelText("Votre territoire")).toHaveValue("Domérat");
    expect(push).not.toHaveBeenCalled();
  });

  it("mène au kit à la validation, au bouton comme à la touche Entrée", async () => {
    const user = userEvent.setup();
    render(<SelecteurTerritoire id="territoire" label="Votre territoire" textes={TEXTES} />);

    await user.click(screen.getByRole("button", { name: "Accéder au kit" }));
    await user.type(screen.getByLabelText("Votre territoire"), "Ludres{Enter}");

    expect(push).toHaveBeenCalledTimes(2);
    expect(push).toHaveBeenLastCalledWith("/kit");
  });
});
