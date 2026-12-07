import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getMatomoSimulationsStats, getTopDepartementsMatomo } from "./tableau-de-bord.service";
import {
  fetchMatomoEvents,
  fetchMatomoEventsByDepartment,
  fetchMatomoUniqueVisitors,
  fetchMatomoSimulationsGroupedByDimension,
} from "../../acquisition/adapters/matomo-api.adapter";
import { db } from "@/shared/database/client";
import { MATOMO_EVENTS } from "@/shared/constants/matomo.constants";

const CALCULE_LE = "2026-11-16T16:42:00.000Z";

// Milieu de mois et de semaine : la fenêtre a des bords à combler, donc plusieurs sous-périodes.
const MILIEU_DE_MOIS = new Date(2026, 8, 8, 14, 30);
// Dernier jour du mois : les 365 jours de « 12m » tombent pile sur douze mois entiers.
const FIN_DE_MOIS = new Date(2026, 10, 30, 14, 30);

vi.mock("@/shared/database/client", () => ({
  db: { select: vi.fn() },
}));

vi.mock("../../acquisition/adapters/matomo-api.adapter", () => ({
  fetchMatomoEvents: vi.fn(),
  fetchMatomoEventsByDepartment: vi.fn(),
  fetchMatomoUniqueVisitors: vi.fn(),
  fetchMatomoSimulationsGroupedByDimension: vi.fn(),
  buildPartnerSegment: vi.fn(() => undefined),
}));

// Dimension département déterministe (indépendante de l'env locale) ; `undefined` simule la variable absente.
const env = vi.hoisted(() => ({ dimensionDepartement: "7" as string | undefined }));
vi.mock("@/shared/config/env.config", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/config/env.config")>();
  return {
    ...actual,
    getClientEnv: () => ({
      ...actual.getClientEnv(),
      NEXT_PUBLIC_MATOMO_DIMENSION_DEPARTEMENT_ID: env.dimensionDepartement,
    }),
  };
});

// countComptesCrees fait db.select().from().where() et lit [{ count }]
function mockComptesCrees(nombre: number) {
  vi.mocked(db.select).mockReturnValue({
    from: vi.fn().mockReturnValue({
      where: vi.fn().mockResolvedValue([{ count: nombre }]),
    }),
  } as never);
}

const eventsAvecSimulations = new Map<string, number>([
  [MATOMO_EVENTS.SIMULATEUR_RESULT_ELIGIBLE, 12],
  [MATOMO_EVENTS.SIMULATEUR_RESULT_NON_ELIGIBLE, 8],
]);

describe("getMatomoSimulationsStats — panne Matomo vs vrai zero", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockComptesCrees(5);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renvoie null (et non 0) quand Matomo est injoignable", async () => {
    vi.mocked(fetchMatomoEvents).mockRejectedValue(new Error("Erreur API Matomo: token_auth invalide"));
    vi.mocked(fetchMatomoUniqueVisitors).mockRejectedValue(new Error("Erreur API Matomo: token_auth invalide"));

    const stats = await getMatomoSimulationsStats("30j");

    expect(stats.simulationsMatomo).toBeNull();
    expect(stats.simulationsEligibles).toBeNull();
    expect(stats.simulationsNonEligibles).toBeNull();
    expect(stats.tauxTransformation).toBeNull();
    expect(stats.visiteursUniques).toBeNull();
  });

  it("trace la cause de la panne dans les logs", async () => {
    const erreur = new Error("Erreur API Matomo: token_auth invalide");
    vi.mocked(fetchMatomoEvents).mockRejectedValue(erreur);
    vi.mocked(fetchMatomoUniqueVisitors).mockRejectedValue(erreur);

    await getMatomoSimulationsStats("30j");

    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("[matomo]"),
      "Erreur API Matomo: token_auth invalide"
    );
  });

  it("distingue un vrai zero Matomo d'une panne", async () => {
    vi.mocked(fetchMatomoEvents).mockResolvedValue(new Map());
    vi.mocked(fetchMatomoUniqueVisitors).mockResolvedValue({ valeur: 0, calculeLe: CALCULE_LE });

    const stats = await getMatomoSimulationsStats("30j");

    expect(stats.simulationsMatomo).toEqual({ valeur: 0, variation: null });
    expect(stats.visiteursUniques).toEqual({ valeur: 0, variation: null, calculeLe: CALCULE_LE });
  });

  it("renvoie les visiteurs uniques meme si les simulations echouent", async () => {
    vi.mocked(fetchMatomoEvents).mockRejectedValue(new Error("timeout"));
    vi.mocked(fetchMatomoUniqueVisitors).mockResolvedValue({ valeur: 4955, calculeLe: CALCULE_LE });

    const stats = await getMatomoSimulationsStats("30j");

    expect(stats.simulationsMatomo).toBeNull();
    expect(stats.visiteursUniques?.valeur).toBe(4955);
  });

  it("renvoie les valeurs Matomo quand tout repond", async () => {
    vi.mocked(fetchMatomoEvents).mockResolvedValue(eventsAvecSimulations);
    vi.mocked(fetchMatomoUniqueVisitors).mockResolvedValue({ valeur: 4955, calculeLe: CALCULE_LE });

    const stats = await getMatomoSimulationsStats("30j");

    expect(stats.simulationsMatomo?.valeur).toBe(20);
    expect(stats.simulationsEligibles?.valeur).toBe(12);
    expect(stats.simulationsNonEligibles?.valeur).toBe(8);
    expect(stats.visiteursUniques?.valeur).toBe(4955);
  });
});

/** Déplie les `date` passés à Matomo en jours, pour vérifier ce que la fenêtre couvre vraiment. */
function joursInterroges(appels: { period?: string; date?: string }[]): string[] {
  const jours: string[] = [];
  for (const { date } of appels) {
    const [debut, fin] = (date ?? "").split(",").map((iso) => {
      const [annee, mois, jour] = iso.split("-").map(Number);
      return new Date(annee, mois - 1, jour);
    });
    for (const courant = new Date(debut); courant <= fin; courant.setDate(courant.getDate() + 1)) {
      jours.push(courant.toDateString());
    }
  }
  return jours;
}

function joursAttendus(debut: string, fin: string): string[] {
  const jours: string[] = [];
  const derniere = new Date(fin);
  for (const courant = new Date(debut); courant <= derniere; courant.setDate(courant.getDate() + 1)) {
    jours.push(courant.toDateString());
  }
  return jours;
}

describe("getMatomoSimulationsStats — fenêtre réellement interrogée sur Matomo", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(MILIEU_DE_MOIS);
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockComptesCrees(5);
    vi.mocked(fetchMatomoEvents).mockResolvedValue(eventsAvecSimulations);
    vi.mocked(fetchMatomoEventsByDepartment).mockResolvedValue(eventsAvecSimulations);
    vi.mocked(fetchMatomoUniqueVisitors).mockResolvedValue({ valeur: 0, calculeLe: CALCULE_LE });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("n'utilise jamais period=range pour les simulations", async () => {
    await getMatomoSimulationsStats("12m");

    const periodes = vi.mocked(fetchMatomoEvents).mock.calls.map(([options]) => options?.period);
    expect(periodes).not.toContain("range");
    expect(periodes.length).toBeGreaterThan(0);
  });

  it("interroge exactement les 90 jours demandés, sans déborder sur les semaines de bord", async () => {
    // Sans découpage, `period=week` sur cette fenêtre ferait renvoyer par Matomo les semaines
    // pleines 08-14/06 et 07-13/09, soit 9 jours hors période comptés dans le total.
    await getMatomoSimulationsStats("90j", "36");

    const appelsCourants = vi
      .mocked(fetchMatomoEventsByDepartment)
      .mock.calls.map(([, , options]) => options ?? {})
      .filter(({ date }) => (date ?? "") >= "2026-06-11");

    const jours = joursInterroges(appelsCourants);
    expect(jours).toEqual(joursAttendus("2026-06-11", "2026-09-08"));
    expect(new Set(jours).size).toBe(jours.length);
  });

  it("ne fait partager aucune journée entre la période courante et la précédente", async () => {
    await getMatomoSimulationsStats("90j");

    const jours = joursInterroges(vi.mocked(fetchMatomoEvents).mock.calls.map(([options]) => options ?? {}));

    // Les deux fenêtres sont demandées dans le même appel de service : un doublon ici signifierait
    // qu'une journée est comptée dans la période courante ET dans la précédente.
    expect(new Set(jours).size).toBe(jours.length);
    expect(jours).toHaveLength(180);
  });

  it("cumule les sous-périodes en un seul total", async () => {
    vi.mocked(fetchMatomoEvents).mockResolvedValue(
      new Map([
        [MATOMO_EVENTS.SIMULATEUR_RESULT_ELIGIBLE, 3],
        [MATOMO_EVENTS.SIMULATEUR_RESULT_NON_ELIGIBLE, 1],
      ])
    );

    const stats = await getMatomoSimulationsStats("90j");
    const nombreAppelsCourants = vi
      .mocked(fetchMatomoEvents)
      .mock.calls.map(([options]) => options?.date ?? "")
      .filter((date) => date >= "2026-06-11").length;

    expect(nombreAppelsCourants).toBeGreaterThan(1);
    expect(stats.simulationsEligibles?.valeur).toBe(3 * nombreAppelsCourants);
    expect(stats.simulationsNonEligibles?.valeur).toBe(1 * nombreAppelsCourants);
  });
});

describe("getTopDepartementsMatomo — une seule unité par colonne, filtre toujours appliqué", () => {
  // Un parcours avec simulation en BDD (Indre par défaut) ; Matomo, lui, ne connaît que le Puy-de-Dôme.
  function mockParcoursIndre(codeDepartement = "36") {
    const parcours = [
      {
        id: "p1",
        userId: "u1",
        rgaSimulationData: { logement: { code_departement: codeDepartement } },
        rgaSimulationDataAgent: null,
      },
    ];
    vi.mocked(db.select).mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue(parcours),
        innerJoin: vi.fn().mockReturnValue({ where: vi.fn().mockResolvedValue([]) }),
      }),
    } as never);
  }

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(MILIEU_DE_MOIS);
    vi.clearAllMocks();
    env.dimensionDepartement = "7";
    vi.spyOn(console, "warn").mockImplementation(() => {});
    mockParcoursIndre();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("lève quand la dimension département n'est pas configurée, au lieu de fabriquer des zéros", async () => {
    env.dimensionDepartement = undefined;

    await expect(getTopDepartementsMatomo("30j")).rejects.toThrow("NEXT_PUBLIC_MATOMO_DIMENSION_DEPARTEMENT_ID");
    expect(fetchMatomoSimulationsGroupedByDimension).not.toHaveBeenCalled();
  });

  it("fusionne les variantes « 3 » et « 03 » de Matomo en une ligne, avec les comptes de la base", async () => {
    mockParcoursIndre("3");
    vi.mocked(fetchMatomoSimulationsGroupedByDimension).mockResolvedValue(
      new Map([
        ["3", { total: 5, eligible: 2, nonEligible: 3 }],
        ["03", { total: 7, eligible: 4, nonEligible: 3 }],
      ])
    );

    const top = await getTopDepartementsMatomo("30j");

    expect(top).toEqual([
      expect.objectContaining({ codeDepartement: "03", simulations: 12, simulationsEligibles: 6, comptesCrees: 1 }),
    ]);
  });

  it("ne complète pas un département absent de Matomo avec des parcours BDD", async () => {
    vi.mocked(fetchMatomoSimulationsGroupedByDimension).mockResolvedValue(
      new Map([["63", { total: 12, eligible: 4, nonEligible: 8 }]])
    );

    const top = await getTopDepartementsMatomo("30j");

    expect(top.find((d) => d.codeDepartement === "36")).toMatchObject({ simulations: 0, comptesCrees: 1 });
    expect(top.find((d) => d.codeDepartement === "63")).toMatchObject({ simulations: 12, simulationsEligibles: 4 });
  });

  it("garde des simulations à 0 plutôt que des parcours quand Matomo ne renvoie rien", async () => {
    vi.mocked(fetchMatomoSimulationsGroupedByDimension).mockResolvedValue(new Map());

    const top = await getTopDepartementsMatomo("30j");

    expect(top).toEqual([expect.objectContaining({ codeDepartement: "36", simulations: 0, comptesCrees: 1 })]);
  });

  it("somme des sous-périodes alignées au lieu d'un `range`, que Matomo recalcule à chaque appel", async () => {
    vi.mocked(fetchMatomoSimulationsGroupedByDimension).mockResolvedValue(
      new Map([["63", { total: 3, eligible: 1, nonEligible: 2 }]])
    );

    const top = await getTopDepartementsMatomo("12m");

    const appels = vi.mocked(fetchMatomoSimulationsGroupedByDimension).mock.calls;
    expect(appels.length).toBeGreaterThan(1);
    expect(appels.every(([, options]) => options?.period !== "range")).toBe(true);
    expect(top.find((d) => d.codeDepartement === "63")).toMatchObject({
      simulations: 3 * appels.length,
      simulationsEligibles: appels.length,
    });
  });

  it("ne fait qu'un appel `month`, sans `range`, quand la fenêtre tombe pile sur des mois entiers", async () => {
    vi.setSystemTime(FIN_DE_MOIS);
    vi.mocked(fetchMatomoSimulationsGroupedByDimension).mockResolvedValue(
      new Map([["63", { total: 3, eligible: 1, nonEligible: 2 }]])
    );

    const top = await getTopDepartementsMatomo("12m");

    const appels = vi.mocked(fetchMatomoSimulationsGroupedByDimension).mock.calls;
    expect(appels.map(([, options]) => options)).toEqual([
      expect.objectContaining({ period: "month", date: "2025-12-01,2026-11-30" }),
    ]);
    expect(top.find((d) => d.codeDepartement === "63")).toMatchObject({ simulations: 3, simulationsEligibles: 1 });
  });

  it("applique le filtre département même quand Matomo ne renvoie rien", async () => {
    vi.mocked(fetchMatomoSimulationsGroupedByDimension).mockResolvedValue(new Map());

    expect(await getTopDepartementsMatomo("30j", "63")).toEqual([]);
  });
});
