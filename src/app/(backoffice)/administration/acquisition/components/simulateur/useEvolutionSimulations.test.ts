import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { useEvolutionSimulations } from "./useEvolutionSimulations";
import { getEvolutionSimulationsAction } from "@/features/backoffice/administration/acquisition/actions/get-evolution-simulations.action";

vi.mock("@/features/backoffice/administration/acquisition/actions/get-evolution-simulations.action", () => ({
  getEvolutionSimulationsAction: vi.fn(),
}));

const action = vi.mocked(getEvolutionSimulationsAction);
const POINTS = [{ mois: "2026-01", total: 608, eligibles: 156, enCours: false }];

describe("useEvolutionSimulations", () => {
  beforeEach(() => vi.clearAllMocks());

  it("charge la série et passe le filtre vide en undefined", async () => {
    action.mockResolvedValue({ success: true, data: POINTS });

    const { result } = renderHook(() => useEvolutionSimulations("", null));

    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.points).toEqual(POINTS);
    expect(result.current.erreur).toBe(false);
    expect(action).toHaveBeenCalledWith(undefined, null);
  });

  it("signale un échec, sans le confondre avec une série vide", async () => {
    action.mockResolvedValue({ success: false, error: "Matomo n'a pas répondu." });

    const { result } = renderHook(() => useEvolutionSimulations("36", "maif"));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.erreur).toBe(true);
    expect(result.current.points).toBeNull();
  });

  it("relance l'appel à la demande", async () => {
    action.mockResolvedValueOnce({ success: false, error: "Matomo n'a pas répondu." });
    action.mockResolvedValueOnce({ success: true, data: POINTS });

    const { result } = renderHook(() => useEvolutionSimulations("", null));
    await waitFor(() => expect(result.current.erreur).toBe(true));

    act(() => result.current.reessayer());

    await waitFor(() => expect(result.current.points).toEqual(POINTS));
    expect(result.current.erreur).toBe(false);
    expect(action).toHaveBeenCalledTimes(2);
  });

  it("recharge quand le département change", async () => {
    action.mockResolvedValue({ success: true, data: POINTS });

    const { result, rerender } = renderHook(({ dep }) => useEvolutionSimulations(dep, null), {
      initialProps: { dep: "" },
    });
    await waitFor(() => expect(result.current.loading).toBe(false));

    rerender({ dep: "36" });

    await waitFor(() => expect(action).toHaveBeenLastCalledWith("36", null));
  });
});
