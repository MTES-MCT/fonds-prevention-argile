import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";

import { htmlDepuisElement } from "./copie-html";
import { BoiteMessage } from "./MessageKit";

const ORIGINE = "https://fonds-prevention-argile.beta.gouv.fr";

function copier(paragraphes: Parameters<typeof BoiteMessage>[0]["paragraphes"], valeurs = {}) {
  const { container } = render(<BoiteMessage id="message" paragraphes={paragraphes} valeurs={valeurs} />);
  return htmlDepuisElement(container.querySelector("#message") as HTMLElement, ORIGINE);
}

describe("htmlDepuisElement", () => {
  it("garde le titre, les intertitres et le gras, sans le surlignage des champs", () => {
    expect(
      copier(["# Votre maison", "Un risque **réel** [dans votre département].", "## Comment faire ?"], {
        "[dans votre département]": "dans l'Indre",
      })
    ).toBe("<h2>Votre maison</h2><p>Un risque <strong>réel</strong> dans l'Indre.</p><h3>Comment faire ?</h3>");
  });

  it("rend les adresses cliquables, sans la ponctuation qui les suit, et garde les retours à la ligne", () => {
    expect(copier(["Bien cordialement,\n👉 Testez : https://exemple.fr/test?mtm_medium=bulletin."])).toBe(
      '<p>Bien cordialement,<br>👉 Testez : <a href="https://exemple.fr/test?mtm_medium=bulletin">https://exemple.fr/test?mtm_medium=bulletin</a>.</p>'
    );
  });

  it("copie une image à son adresse complète et à sa taille", () => {
    expect(copier([{ image: "/images/qr.png", alt: "QR code vers le site", largeur: 150, hauteur: 150 }])).toBe(
      `<p><img src="${ORIGINE}/images/qr.png" alt="QR code vers le site" width="150" height="150"></p>`
    );
  });

  it("échappe le texte, pour qu'un message ne glisse pas de balise", () => {
    expect(copier(['Prix < 5 € & "gratuit"'])).toBe("<p>Prix &lt; 5 € &amp; &quot;gratuit&quot;</p>");
  });
});
