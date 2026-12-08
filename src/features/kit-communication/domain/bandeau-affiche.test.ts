import { describe, expect, it } from "vitest";

import { bandeauAffiche, miseEnPageBandeau, tailleSurUneLigne, type LibellesBandeau } from "./bandeau-affiche";
import type { StructureLocale } from "./structure-locale";

const LIBELLES: LibellesBandeau = {
  conseiller: "Votre conseiller local : {nom}",
  neutre: "Votre conseiller local vous accompagne",
  telephone: "Tél : {numero}",
  site: "fonds-prevention-argile.beta.gouv.fr",
};

const ADIL: StructureLocale = {
  nom: "Adil 36",
  email: "rga@adil36.example",
  telephone: "02 00 00 00 00",
  adresse: null,
  horaires: null,
  zone: null,
};

describe("bandeauAffiche", () => {
  it("nomme la structure qui couvre seule le territoire, avec son téléphone et son e-mail", () => {
    expect(bandeauAffiche([ADIL], LIBELLES)).toEqual({
      titre: "Votre conseiller local : Adil 36",
      contact: "Tél : 02 00 00 00 00 - rga@adil36.example",
      logo: null,
    });
  });

  it("ne garde que les coordonnées connues, et renvoie au site quand il n'y en a aucune", () => {
    expect(bandeauAffiche([{ ...ADIL, telephone: null }], LIBELLES).contact).toBe("rga@adil36.example");
    expect(bandeauAffiche([{ ...ADIL, email: null }], LIBELLES).contact).toBe("Tél : 02 00 00 00 00");
    expect(bandeauAffiche([{ ...ADIL, email: null, telephone: null }], LIBELLES).contact).toBe(LIBELLES.site);
  });

  it("porte le logo de la structure quand il est déposé", () => {
    const logo = "/images/kit-de-communication/logos/adil-36.png";

    expect(bandeauAffiche([{ ...ADIL, logo }], LIBELLES).logo).toBe(logo);
  });

  it("reste neutre, sans logo, sans structure ou quand plusieurs se partagent le territoire", () => {
    const neutre = { titre: LIBELLES.neutre, contact: LIBELLES.site, logo: null };
    const avecLogo = { ...ADIL, logo: "/images/kit-de-communication/logos/adil-36.png" };

    expect(bandeauAffiche([], LIBELLES)).toEqual(neutre);
    expect(bandeauAffiche([avecLogo, { ...ADIL, nom: "Soliha 36" }], LIBELLES)).toEqual(neutre);
  });
});

describe("tailleSurUneLigne", () => {
  it("garde la taille voulue pour un texte court", () => {
    expect(tailleSurUneLigne("Adil 36", 500, 16)).toBe(16);
  });

  it("réduit la taille d'un texte trop long pour la largeur", () => {
    const taille = tailleSurUneLigne("Votre conseiller local : Soliha Dordogne - Périgord", 440, 16);

    expect(taille).toBeLessThan(16);
    expect(taille).toBeGreaterThan(10);
  });
});

describe("miseEnPageBandeau", () => {
  it("réserve la place du logo : le même titre long s'écrit plus petit", () => {
    const bandeau = bandeauAffiche([{ ...ADIL, nom: "Soliha Dordogne - Périgord" }], LIBELLES);

    expect(miseEnPageBandeau({ ...bandeau, logo: "/logo.png" }).tailleTitre).toBeLessThan(
      miseEnPageBandeau(bandeau).tailleTitre
    );
  });
});
