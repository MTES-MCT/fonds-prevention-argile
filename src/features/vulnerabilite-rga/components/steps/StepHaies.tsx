"use client";

import { useState } from "react";
import { QuestionStep } from "../shared/QuestionStep";
import Image from "next/image";
import schemaHaies from "../illustrations/SchemaHaies.svg";
import type { ReponseHaies, PartialVulnerabiliteReponses } from "../../domain/types/vulnerabilite-reponses.types";

interface StepHaiesProps {
  initialValue?: ReponseHaies;
  numeroEtape: number;
  totalEtapes: number;
  canGoBack: boolean;
  onSubmit: (data: PartialVulnerabiliteReponses) => void;
  onBack: () => void;
}

export function StepHaies({ initialValue, numeroEtape, totalEtapes, canGoBack, onSubmit, onBack }: StepHaiesProps) {
  const [selected, setSelected] = useState<ReponseHaies | undefined>(initialValue);

  return (
    <QuestionStep<ReponseHaies>
      fieldsetName="haies"
      critereId="haies"
      title="Y a-t-il une haie proche de la maison ?"
      illustration={<Image src={schemaHaies} alt="" className="w-full h-auto" />}
      description="Comme un arbre, une haie dense et proche de la maison assèche l'argile à son pied, ce qui favorise son retrait et le RGA. Plus la haie est haute et large, plus elle ira puiser de l'eau dans le sol."
      options={[
        { value: "proches_denses", label: "Proche des fondations et dense" },
        {
          value: "proches_moyennement_denses",
          label: "Proche des fondations (moins de 2 mètres), moyennement dense",
        },
        { value: "eloignees_peu_denses", label: "Éloignée des fondations et peu dense" },
        { value: "aucune", label: "Pas de haie" },
        { value: "ne_sais_pas", label: "Je ne sais pas" },
      ]}
      selected={selected}
      onSelect={setSelected}
      numeroEtape={numeroEtape}
      totalEtapes={totalEtapes}
      canGoBack={canGoBack}
      onBack={onBack}
      onNext={() => selected && onSubmit({ vegetation: { haies: selected } })}
    />
  );
}
