import { describe, expect, it } from "vitest";
import type { PartialRGASimulationData } from "@/shared/domain/types";
import { simulationAnonymePayloadSchema, toSimulationAnonymePayload } from "./simulation-anonyme-payload";

const reponses: PartialRGASimulationData = {
  logement: {
    adresse: "94 Rue de Notz 36000 Châteauroux",
    code_region: "24",
    code_departement: "36",
    epci: "243600327",
    commune: "36044",
    commune_nom: "Châteauroux",
    coordonnees: "46.81,1.69",
    clef_ban: "36044_1234_00094",
    rnb: "ABCD1234",
    annee_de_construction: "1975",
    niveaux: 2,
    zone_dexposition: "fort",
    type: "maison",
    mitoyen: false,
    proprietaire_occupant: true,
  },
  rga: { assure: true, indemnise_indemnise_rga: false, sinistres: "saine", demande_catnat_en_cours: false },
  menage: { revenu_rga: 21000, personnes: 2 },
};

describe("toSimulationAnonymePayload", () => {
  it("ne laisse sortir ni adresse, ni intercommunalité, ni coordonnées, ni identifiant de bâtiment", () => {
    const charge = JSON.stringify(toSimulationAnonymePayload(reponses, null));

    // « 36044_ » : la clé BAN, qui désigne le numéro dans la rue, ne doit pas suivre le code de la commune.
    for (const interdit of ["Notz", "36000", "243600327", "46.81", "ABCD1234", "36044_", "clef"]) {
      expect(charge).not.toContain(interdit);
    }
  });

  it("garde la commune de l'adresse, code INSEE et nom", () => {
    const charge = toSimulationAnonymePayload(reponses, null);

    expect(charge).toMatchObject({ codeCommune: "36044", nomCommune: "Châteauroux" });
    expect(simulationAnonymePayloadSchema.safeParse(charge).success).toBe(true);
  });

  it("rend son zéro de tête à un code de commune stocké en nombre", () => {
    const charge = toSimulationAnonymePayload(
      { logement: { ...reponses.logement, commune: 3023 as unknown as string, commune_nom: "Bessay-sur-Allier" } },
      null
    );

    expect(charge.codeCommune).toBe("03023");
  });

  it.each([
    ["un code hors format", { commune: "Châteauroux" }, "codeCommune"],
    ["un nom qui porte autre chose qu'un nom", { commune_nom: "94 Rue de Notz ; DROP" }, "nomCommune"],
    ["un nom trop long", { commune_nom: "A".repeat(81) }, "nomCommune"],
  ] as const)("écarte %s sans refuser la simulation", (_cas, logement, cle) => {
    const charge = toSimulationAnonymePayload({ logement: { ...reponses.logement, ...logement } }, null);

    expect(charge[cle]).toBeUndefined();
    expect(simulationAnonymePayloadSchema.safeParse(charge).success).toBe(true);
  });

  it("garde le département au format officiel et les réponses", () => {
    const charge = toSimulationAnonymePayload(
      { ...reponses, logement: { ...reponses.logement, code_departement: 3 as unknown as string } },
      "maif"
    );

    expect(charge).toMatchObject({
      codeDepartement: "03",
      partenaire: "maif",
      typeLogement: "maison",
      zoneExposition: "fort",
      anneeConstruction: 1975,
      niveaux: 2,
      personnes: 2,
      revenu: 21000,
    });
    expect(simulationAnonymePayloadSchema.safeParse(charge).success).toBe(true);
  });

  it("écarte un partenaire inconnu au lieu de l'enregistrer", () => {
    expect(toSimulationAnonymePayload(reponses, "site-inconnu").partenaire).toBeUndefined();
  });

  it("garde la différence entre hors zone argileuse (null) et question non posée", () => {
    const horsZone = toSimulationAnonymePayload({ logement: { ...reponses.logement, zone_dexposition: null } }, null);
    const sansAdresse = toSimulationAnonymePayload({ logement: { type: "appartement" } }, null);

    expect(horsZone.zoneExposition).toBeNull();
    expect(sansAdresse.zoneExposition).toBeUndefined();
    expect(simulationAnonymePayloadSchema.safeParse(JSON.parse(JSON.stringify(horsZone))).success).toBe(true);
  });
});

describe("simulationAnonymePayloadSchema", () => {
  it.each([
    ["une adresse glissée dans la charge", { adresse: "94 Rue de Notz" }],
    ["une clé de commune hors schéma", { commune: "36044" }],
    ["un code de commune mal formé", { codeCommune: "3604" }],
    ["un nom de commune qui porte une adresse", { nomCommune: "94 Rue de Notz, 36000 Châteauroux" }],
    ["un type de logement inconnu", { typeLogement: "château" }],
    ["un département mal formé", { codeDepartement: "Indre" }],
    ["un partenaire inconnu", { partenaire: "site-inconnu" }],
    ["un revenu négatif", { revenu: -1 }],
    ["un nombre de personnes nul", { personnes: 0 }],
  ])("refuse %s", (_cas, charge) => {
    expect(simulationAnonymePayloadSchema.safeParse(charge).success).toBe(false);
  });
});
