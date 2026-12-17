"use client";

import { useState } from "react";
import { QuestionStep } from "../shared/QuestionStep";
import type { ReponseEtatMaison, PartialVulnerabiliteReponses } from "../../domain/types/vulnerabilite-reponses.types";

interface StepEtatMaisonVulnerabiliteProps {
  initialValue?: ReponseEtatMaison;
  numeroEtape: number;
  totalEtapes: number;
  canGoBack: boolean;
  onSubmit: (data: PartialVulnerabiliteReponses) => void;
  onBack: () => void;
}

// Libellés et précisions repris de l'étape « État de la maison » du simulateur d'éligibilité.
export function StepEtatMaisonVulnerabilite({
  initialValue,
  numeroEtape,
  totalEtapes,
  canGoBack,
  onSubmit,
  onBack,
}: StepEtatMaisonVulnerabiliteProps) {
  const [selected, setSelected] = useState<ReponseEtatMaison | undefined>(initialValue);

  return (
    <QuestionStep<ReponseEtatMaison>
      fieldsetName="etat-maison"
      critereId="etat_maison"
      title="Quel est l'état de la maison ?"
      description="Des fissures sur les murs, les cloisons ou les plafonds sont souvent les premiers signes du retrait-gonflement des argiles. Cette réponse ne change pas le résultat du test, mais elle compte pour l'accès au fonds de prévention."
      options={[
        { value: "saine", label: "Saine", precision: "Aucune fissure visible, à l'intérieur comme à l'extérieur" },
        {
          value: "tres_peu_endommagee",
          label: "Très peu endommagée",
          precision: "Micro-fissures (5 mm d'écartement maximum) sur les murs extérieurs et/ou intérieurs",
        },
        {
          value: "endommagee",
          label: "Endommagée",
          precision:
            "Fissures importantes (supérieures à 5 mm d'écartement) sur les murs extérieurs et/ou intérieurs, les doublages et les cloisons, les planchers et les plafonds",
        },
        {
          value: "tres_endommagee",
          label: "Très endommagée",
          precision:
            "Des désordres structuraux sont présents et empêchent l'usage normal de l'habitation (par exemple : portes et/ou fenêtres qui ne ferment plus)",
        },
      ]}
      selected={selected}
      onSelect={setSelected}
      numeroEtape={numeroEtape}
      totalEtapes={totalEtapes}
      canGoBack={canGoBack}
      onBack={onBack}
      onNext={() => selected && onSubmit({ maison: { etat_maison: selected } })}
    />
  );
}
