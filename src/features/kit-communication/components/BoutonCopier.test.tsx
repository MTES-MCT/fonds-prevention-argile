import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { BoutonCopier } from "./BoutonCopier";

class FauxClipboardItem {
  constructor(readonly contenus: Record<string, Blob>) {}
}

function cible(html: string, texte: string) {
  const element = document.createElement("div");
  element.id = "message";
  element.innerHTML = html;
  // jsdom ne calcule pas innerText.
  Object.defineProperty(element, "innerText", { value: texte });
  document.body.append(element);
}

describe("BoutonCopier", () => {
  const write = vi.fn();
  const writeText = vi.fn();

  beforeEach(() => {
    write.mockReset().mockResolvedValue(undefined);
    writeText.mockReset().mockResolvedValue(undefined);
    vi.stubGlobal("ClipboardItem", FauxClipboardItem);
    Object.defineProperty(navigator, "clipboard", { value: { write, writeText }, configurable: true });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    document.getElementById("message")?.remove();
  });

  it("copie le message en texte brut et en HTML, ses adresses devenues des liens", async () => {
    cible('<p>Testez : <span class="surligne">https://exemple.fr/test</span></p>', "Testez : https://exemple.fr/test");
    render(<BoutonCopier cibleId="message" label="Copier" labelCopie="Copié" />);

    await userEvent.click(screen.getByRole("button", { name: "Copier" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "Copié" })).toBeInTheDocument());
    const [[[item]]] = write.mock.calls as [[[FauxClipboardItem]]];
    expect(await item.contenus["text/plain"].text()).toBe("Testez : https://exemple.fr/test");
    expect(await item.contenus["text/html"].text()).toBe(
      '<p>Testez : <a href="https://exemple.fr/test">https://exemple.fr/test</a></p>'
    );
    expect(writeText).not.toHaveBeenCalled();
  });

  it("copie au moins le texte brut quand le navigateur refuse le HTML", async () => {
    write.mockRejectedValue(new Error("refusé"));
    cible("<p>Bonjour</p>", "Bonjour");
    render(<BoutonCopier cibleId="message" label="Copier" labelCopie="Copié" />);

    await userEvent.click(screen.getByRole("button", { name: "Copier" }));

    await waitFor(() => expect(writeText).toHaveBeenCalledWith("Bonjour"));
  });
});
