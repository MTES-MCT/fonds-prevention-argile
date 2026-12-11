import { describe, expect, it } from "vitest";

import { htmlDepuisTexte } from "./copie-html";

describe("htmlDepuisTexte", () => {
  it("rend les adresses cliquables, sans la ponctuation qui les suit", () => {
    expect(htmlDepuisTexte("Testez votre maison : https://exemple.fr/test?mtm_medium=bulletin.")).toBe(
      '<p>Testez votre maison : <a href="https://exemple.fr/test?mtm_medium=bulletin">https://exemple.fr/test?mtm_medium=bulletin</a>.</p>'
    );
  });

  it("garde les paragraphes et les retours à la ligne du message", () => {
    expect(htmlDepuisTexte("Bonjour,\n\nBien cordialement,\n[Signature]\n\n\n")).toBe(
      "<p>Bonjour,</p><p>Bien cordialement,<br>[Signature]</p>"
    );
  });

  it("échappe le texte, pour qu'un message ne glisse pas de balise", () => {
    expect(htmlDepuisTexte('Prix < 5 € & "gratuit"')).toBe("<p>Prix &lt; 5 € &amp; &quot;gratuit&quot;</p>");
  });

  it("lie plusieurs adresses d'une même ligne", () => {
    expect(htmlDepuisTexte("https://a.fr et https://b.fr/x")).toBe(
      '<p><a href="https://a.fr">https://a.fr</a> et <a href="https://b.fr/x">https://b.fr/x</a></p>'
    );
  });
});
