import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { BandeauWebinaire } from "./BandeauWebinaire";

const TEXTES = {
  title: "Participez au webinaire jeudi à 11h",
  text: "Embarquer les habitants",
  lien_label: "Rejoindre la visio",
  fermer: "Masquer le message",
};

describe("BandeauWebinaire", () => {
  it("annonce le webinaire, puis disparaît quand on le masque", async () => {
    const user = userEvent.setup();
    render(<BandeauWebinaire textes={TEXTES} />);

    expect(screen.getByRole("link", { name: TEXTES.lien_label })).toHaveAttribute("target", "_blank");

    await user.click(screen.getByRole("button", { name: TEXTES.fermer }));

    expect(screen.queryByText(TEXTES.title)).not.toBeInTheDocument();
  });
});
