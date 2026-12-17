import TravauxEligiblesTemplate from "../components/TravauxEligiblesTemplate";
import content from "./content/content.json";
import { metadataTravaux } from "../utils/metadata";

export const metadata = metadataTravaux({
  titre: "Canalisations d'évacuation des eaux pluviales",
  texte: content.une_des_solutions[0],
  chemin: content.pageLink,
});

export default function PoseCanalisationEvacuationEauxPluviales() {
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
