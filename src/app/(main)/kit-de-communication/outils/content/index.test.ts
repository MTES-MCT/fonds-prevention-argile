import { describe, expect, it } from "vitest";

import { CONTENUS_OUTILS } from ".";

const CANAUX: Record<string, string> = { panneaupocket: "panneaupocket", reseaux: "rs", bulletin: "bulletin" };

describe("contenus des outils du kit", () => {
  it.each(Object.entries(CANAUX))("chaque lien de %s porte son canal de diffusion", (outil, canal) => {
    const liens = CONTENUS_OUTILS[outil].messages.flatMap(
      (message) => message.paragraphes.join("\n").match(/https:\/\/\S+/g) ?? []
    );

    expect(liens.length).toBeGreaterThan(0);
    for (const lien of liens) expect(new URL(lien).searchParams.get("mtm_medium")).toBe(canal);
  });

  it("ne laisse aucun lien à compléter par la collectivité", () => {
    const textes = Object.values(CONTENUS_OUTILS).flatMap((contenu) =>
      contenu.messages.flatMap((message) => message.paragraphes)
    );

    expect(textes.filter((texte) => /\[lien/i.test(texte))).toEqual([]);
  });
});
