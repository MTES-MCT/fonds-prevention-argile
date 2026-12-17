import { describe, expect, it } from "vitest";

import { IMAGE_PARTAGE_PAR_DEFAUT, construireMetadata, imagePartage, titreAvecSite } from "./metadata";
import { resumer } from "./texte";

describe("titreAvecSite", () => {
  it("ajoute le nom du site une seule fois", () => {
    expect(titreAvecSite("Statistiques")).toBe("Statistiques | Fonds Prévention Argile");
    expect(titreAvecSite("RGA à Cambrai | Fonds Prévention Argile")).toBe("RGA à Cambrai | Fonds Prévention Argile");
  });

  it("reconnaît le nom du site quelle que soit sa casse", () => {
    expect(titreAvecSite("Politique – Fonds prévention argile")).toBe("Politique – Fonds prévention argile");
  });
});

describe("construireMetadata", () => {
  const meta = construireMetadata({ titre: "Statistiques", description: "Chiffres clés.", chemin: "/stats" });

  it("aligne le canonique et l'adresse de partage sur le même chemin", () => {
    expect(meta.alternates?.canonical).toBe("/stats");
    expect(meta.openGraph?.url).toBe("/stats");
  });

  it("répète titre et description dans Open Graph et Twitter", () => {
    expect(meta.openGraph).toMatchObject({
      title: meta.title,
      description: "Chiffres clés.",
      siteName: "Fonds Prévention Argile",
    });
    expect(meta.twitter).toMatchObject({
      card: "summary_large_image",
      title: meta.title,
      description: "Chiffres clés.",
    });
  });

  it("pose toujours une image de 1200 x 630 avec son texte alternatif", () => {
    expect(meta.openGraph?.images).toEqual([IMAGE_PARTAGE_PAR_DEFAUT]);
    expect(IMAGE_PARTAGE_PAR_DEFAUT).toMatchObject({ width: 1200, height: 630 });
    expect(IMAGE_PARTAGE_PAR_DEFAUT.alt).not.toBe("");
    expect(meta.twitter?.images).toEqual([IMAGE_PARTAGE_PAR_DEFAUT.url]);
  });

  it("prend l'image demandée plutôt que celle par défaut", () => {
    const image = imagePartage("rga/commune/cambrai", "RGA à Cambrai");
    const avecImage = construireMetadata({ titre: "t", description: "d", chemin: "/rga/commune/cambrai", image });
    expect(image.url).toMatch(/^\/og\/rga\/commune\/cambrai\?v=/);
    expect(avecImage.openGraph?.images).toEqual([image]);
  });

  it("ne pose robots que si on le demande", () => {
    expect(meta.robots).toBeUndefined();
    expect(construireMetadata({ titre: "t", description: "d", chemin: "/x", robots: "noindex, nofollow" }).robots).toBe(
      "noindex, nofollow"
    );
  });

  it("garde le type article pour un retour d'expérience", () => {
    expect(construireMetadata({ titre: "t", description: "d", chemin: "/x", type: "article" }).openGraph).toMatchObject(
      {
        type: "article",
      }
    );
  });
});

describe("resumer", () => {
  it("laisse intact un texte assez court", () => {
    expect(resumer("Un texte court.")).toBe("Un texte court.");
  });

  it("coupe à la dernière phrase entière quand elle est assez avancée", () => {
    const texte = `${"Première phrase assez longue pour peser dans le résumé, avec plusieurs mots. ".repeat(1)}Seconde phrase qui dépasse la limite de cent soixante caractères et qui ne doit donc pas apparaître dans la description.`;
    expect(resumer(texte)).toBe("Première phrase assez longue pour peser dans le résumé, avec plusieurs mots.");
  });

  it("coupe au dernier mot avec des points de suspension sinon", () => {
    const resume = resumer("mot ".repeat(80));
    expect(resume.length).toBeLessThanOrEqual(160);
    expect(resume.endsWith("…")).toBe(true);
    expect(resume).not.toMatch(/\s…$/);
  });

  it("normalise les espaces", () => {
    expect(resumer("a   b\n c")).toBe("a b c");
  });
});
