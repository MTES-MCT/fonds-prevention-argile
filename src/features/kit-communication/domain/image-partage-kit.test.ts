import { describe, expect, it } from "vitest";

import { descriptionPartageOutil } from "./image-partage-kit";

describe("descriptionPartageOutil", () => {
  it("complète une accroche courte pour atteindre une description de partage", () => {
    expect(descriptionPartageOutil("Messages courts à diffuser sur votre territoire")).toBe(
      "Messages courts à diffuser sur votre territoire. Un outil du kit de communication du Fonds Prévention Argile pour les collectivités."
    );
  });

  it("ne double pas le point final et s'arrête à une phrase entière quand le tout est trop long", () => {
    expect(descriptionPartageOutil("Accroche déjà ponctuée.")).not.toContain("..");
    const longue = "Texte de présentation complet du dispositif pour un dossier, un site ou un document officiel";
    expect(descriptionPartageOutil(longue)).toBe(`${longue}.`);
  });
});
