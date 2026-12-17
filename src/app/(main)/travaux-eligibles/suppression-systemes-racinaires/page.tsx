import TravauxEligiblesTemplate from "../components/TravauxEligiblesTemplate";
import content from "./content/content.json";
import { metadataTravaux } from "../utils/metadata";

export const metadata = metadataTravaux({
  titre: "Suppression des systèmes racinaires trop proches",
  texte: content.une_des_solutions[0],
  chemin: content.pageLink,
});

export default function SuppressionSystemesRacinaires() {
  return (
    <TravauxEligiblesTemplate
      title={content.title}
      pageLink={content.pageLink}
      tag={content.tag}
      image={content.image}
      une_des_solutions={content.une_des_solutions}
      solutions={content.solutions}
      pourquoi_solution_efficace={content.pourquoi_solution_efficace}
      quand_mettre_en_oeuvre={content.quand_mettre_en_oeuvre}
      a_retenir={content.a_retenir}
    />
  );
}
