import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { OUTILS_LIVRES } from "@/features/kit-communication/domain/kit-routes";
import { trouverOutil } from "@/features/kit-communication/domain/outils-kit";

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
      contenu.messages.flatMap((message) => message.paragraphes.filter((paragraphe) => typeof paragraphe === "string"))
    );

    expect(textes.filter((texte) => /\[lien/i.test(texte))).toEqual([]);
  });
});

describe("mise en forme des messages", () => {
  it("ferme chaque passage en gras", () => {
    const textes = Object.values(CONTENUS_OUTILS).flatMap((contenu) =>
      contenu.messages.flatMap((message) => message.paragraphes.filter((paragraphe) => typeof paragraphe === "string"))
    );

    expect(textes.filter((texte) => (texte.match(/\*\*/g) ?? []).length % 2 === 1)).toEqual([]);
  });

  it("ne pose dans un message que des images déposées sur le site", () => {
    const images = Object.values(CONTENUS_OUTILS).flatMap((contenu) =>
      contenu.messages.flatMap((message) => message.paragraphes.filter((paragraphe) => typeof paragraphe !== "string"))
    );

    expect(images.length).toBeGreaterThan(0);
    for (const { image } of images) expect(existsSync(resolve("public", `.${image}`))).toBe(true);
  });
});

describe("outils livrés", () => {
  it("donne un contenu à chaque outil livré, et à aucun autre", () => {
    expect(Object.keys(CONTENUS_OUTILS).sort()).toEqual([...OUTILS_LIVRES].sort());
  });

  it("ne livre que des outils du catalogue", () => {
    for (const outil of OUTILS_LIVRES) expect(trouverOutil(outil)).not.toBeNull();
  });
});
