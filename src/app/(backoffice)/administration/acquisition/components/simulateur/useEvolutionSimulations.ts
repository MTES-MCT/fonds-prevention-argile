"use client";

import { useCallback, useEffect, useState } from "react";
import { getEvolutionSimulationsAction } from "@/features/backoffice/administration/acquisition/actions/get-evolution-simulations.action";
import type { PointEvolutionSimulations } from "@/features/backoffice/administration/acquisition/domain/evolution-simulations";
import type { PartnerKey } from "@/shared/domain/partners";

/** Série depuis le lancement : suit le département et le partenaire, pas la période. */
export function useEvolutionSimulations(codeDepartement: string, partner: PartnerKey | null) {
  const [points, setPoints] = useState<PointEvolutionSimulations[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [erreur, setErreur] = useState(false);
  const [tentative, setTentative] = useState(0);

  useEffect(() => {
    let annule = false;
    setPoints(null);
    setErreur(false);
    setLoading(true);

    getEvolutionSimulationsAction(codeDepartement || undefined, partner)
      .then((result) => {
        if (annule) return;
        if (result.success) setPoints(result.data);
        else setErreur(true);
      })
      .catch(() => {
        if (!annule) setErreur(true);
      })
      .finally(() => {
        if (!annule) setLoading(false);
      });

    return () => {
      annule = true;
    };
  }, [codeDepartement, partner, tentative]);

  const reessayer = useCallback(() => setTentative((n) => n + 1), []);

  return { points, loading, erreur, reessayer };
}
