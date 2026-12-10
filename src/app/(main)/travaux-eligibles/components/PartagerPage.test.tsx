import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import contentCommon from "../content/common.json";
import PartagerPage from "./PartagerPage";

const URL_PAGE = "https://exemple.test/travaux-eligibles/test-permeabilite-sol";
const TITRE = "Réalisation d'un test de perméabilité du sol";

describe("PartagerPage", () => {
  it("propose le partage sur les réseaux et par courriel, avec l'adresse de la page", () => {
    render(<PartagerPage url={URL_PAGE} titre={TITRE} />);
    const { partager } = contentCommon;
    const adresse = encodeURIComponent(URL_PAGE);

    for (const [label, debut] of [
      [partager.facebook, "https://www.facebook.com/sharer.php?u="],
      [partager.x, "https://twitter.com/intent/tweet?url="],
      [partager.linkedin, "https://www.linkedin.com/shareArticle?url="],
    ]) {
      const lien = screen.getByRole("link", { name: label });
      expect(lien.getAttribute("href")).toContain(`${debut}${adresse}`);
      expect(lien).toHaveAttribute("target", "_blank");
      expect(lien.getAttribute("rel")).toContain("noopener");
    }
    expect(screen.getByRole("link", { name: partager.courriel })).toHaveAttribute(
      "href",
      `mailto:?subject=${encodeURIComponent(TITRE)}&body=${adresse}`
    );
  });

  it("copie l'adresse de la page et le confirme aux lecteurs d'écran", async () => {
    const user = userEvent.setup();
    render(<PartagerPage url={URL_PAGE} titre={TITRE} />);

    await user.click(screen.getByRole("button", { name: contentCommon.partager.copier }));

    expect(await navigator.clipboard.readText()).toBe(URL_PAGE);
    expect(screen.getByText(contentCommon.partager.copie)).toBeInTheDocument();
  });
});
