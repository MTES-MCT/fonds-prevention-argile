import { beforeEach, describe, expect, it, vi } from "vitest";
import { getSession } from "@/features/auth/server";
import { debitActionDepasse } from "@/shared/services/limitation-debit/limitation-debit";
import { enregistrerSimulationAnonyme } from "../services/enregistrer-simulation-anonyme.service";
import { enregistrerSimulationAnonymeAction } from "./enregistrer-simulation-anonyme.actions";

vi.mock("@/features/auth/server", () => ({
  getSession: vi.fn(),
  AUTH_METHODS: { FRANCECONNECT: "franceconnect", PROCONNECT: "proconnect" },
}));
vi.mock("@/shared/services/limitation-debit/limitation-debit", () => ({ debitActionDepasse: vi.fn() }));
vi.mock("../services/enregistrer-simulation-anonyme.service", () => ({ enregistrerSimulationAnonyme: vi.fn() }));

const session = vi.mocked(getSession);
const depasse = vi.mocked(debitActionDepasse);
const enregistrer = vi.mocked(enregistrerSimulationAnonyme);

const charge = { codeDepartement: "36", typeLogement: "maison", zoneExposition: "moyen" };

describe("enregistrerSimulationAnonymeAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    session.mockResolvedValue(null);
    depasse.mockResolvedValue(false);
    enregistrer.mockResolvedValue(true);
  });

  it("enregistre sans compte une simulation valide", async () => {
    await enregistrerSimulationAnonymeAction(charge);

    expect(enregistrer).toHaveBeenCalledWith(charge, { connecte: false });
  });

  it("marque « connecté » un demandeur FranceConnect, sans transmettre son identifiant", async () => {
    session.mockResolvedValue({ userId: "u-1", authMethod: "franceconnect" } as Awaited<ReturnType<typeof getSession>>);

    await enregistrerSimulationAnonymeAction(charge);

    expect(enregistrer).toHaveBeenCalledWith(charge, { connecte: true });
    expect(JSON.stringify(enregistrer.mock.calls[0])).not.toContain("u-1");
  });

  it("ne compte pas un agent ProConnect comme un demandeur connecté", async () => {
    session.mockResolvedValue({ userId: "a-1", authMethod: "proconnect" } as Awaited<ReturnType<typeof getSession>>);

    await enregistrerSimulationAnonymeAction(charge);

    expect(enregistrer).toHaveBeenCalledWith(charge, { connecte: false });
  });

  it("au-delà du plafond d'appels, n'écrit rien et ne lit même pas la charge", async () => {
    depasse.mockResolvedValue(true);

    await enregistrerSimulationAnonymeAction(charge);

    expect(depasse).toHaveBeenCalledWith("ecriturePublique");
    expect(enregistrer).not.toHaveBeenCalled();
    expect(session).not.toHaveBeenCalled();
  });

  it.each([
    ["une adresse", { ...charge, adresse: "94 Rue de Notz" }],
    ["une valeur hors liste", { ...charge, typeLogement: "château" }],
    ["autre chose qu'un objet", "simulation"],
  ])("refuse une charge qui porte %s, sans la journaliser", async (_cas, invalide) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    await enregistrerSimulationAnonymeAction(invalide);

    expect(enregistrer).not.toHaveBeenCalled();
    expect(JSON.stringify(warn.mock.calls)).not.toContain("Notz");
    warn.mockRestore();
  });

  it("avale un échec de la base : le résultat du visiteur ne doit jamais en dépendre", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    enregistrer.mockRejectedValue(new Error("connexion refusée"));

    await expect(enregistrerSimulationAnonymeAction(charge)).resolves.toBeUndefined();
    error.mockRestore();
  });
});
