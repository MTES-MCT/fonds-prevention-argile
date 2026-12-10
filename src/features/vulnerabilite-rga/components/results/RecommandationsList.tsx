import { useId } from "react";
import { RecommandationCard } from "./RecommandationCard";
import { CATEGORIES_AFFICHAGE } from "../../domain/value-objects/grille-categorisation";
import type { SectionRecommandations } from "../../domain/services/recommandations.service";

interface RecommandationsListProps {
  sections: SectionRecommandations[];
}

function nombreDePoints(section: SectionRecommandations): string {
  const nombre = section.recommandations.length;
  return `${nombre} ${nombre > 1 ? "points identifiés" : "point identifié"}`;
}

function Fiches({ section }: { section: SectionRecommandations }) {
  return (
    <>
      {section.explication && <p className="fr-text--sm fr-mb-2w">{section.explication}</p>}
      {section.recommandations.map((recommandation) => (
        <RecommandationCard key={recommandation.id} recommandation={recommandation} categorie={section.categorie} />
      ))}
    </>
  );
}

export function RecommandationsList({ sections }: RecommandationsListProps) {
  const idAccordeons = useId();

  if (sections.length === 0) {
    return (
      <p className="fr-text--sm fr-mt-4w" style={{ color: "var(--text-mention-grey)" }}>
        Aucun point critique, de vigilance ou à surveiller n&apos;a été identifié sur l&apos;environnement proche de
        votre logement.
      </p>
    );
  }

  // Seuls les points critiques restent dépliés : les autres alourdissaient l'écran sans être prioritaires.
  const critiques = sections.filter((section) => section.categorie === "critique");
  const repliees = sections.filter((section) => section.categorie !== "critique");

  return (
    <div className="fr-mt-4w">
      {critiques.map((section) => (
        <section key={section.categorie} className="fr-mb-6w">
          <div
            className="fr-pt-2w fr-mb-2w"
            style={{ borderTop: `4px solid ${CATEGORIES_AFFICHAGE[section.categorie].accent.token}` }}>
            <h2 className="fr-h4 fr-mb-1v">{section.titre}</h2>
            <p className="fr-text--sm fr-mb-0" style={{ color: "var(--text-mention-grey)" }}>
              {nombreDePoints(section)}
            </p>
          </div>
          <Fiches section={section} />
        </section>
      ))}

      {repliees.length > 0 && (
        <div className="fr-accordions-group fr-mb-6w" data-fr-group="false">
          {repliees.map((section) => {
            const collapseId = `${idAccordeons}-${section.categorie}`;
            return (
              <section
                key={section.categorie}
                className="fr-accordion"
                style={{ borderLeft: `4px solid ${CATEGORIES_AFFICHAGE[section.categorie].accent.token}` }}>
                <h2 className="fr-accordion__title">
                  <button type="button" className="fr-accordion__btn" aria-expanded="false" aria-controls={collapseId}>
                    <span>
                      {section.titre}{" "}
                      <span className="fr-text--sm fr-text--regular" style={{ color: "var(--text-mention-grey)" }}>
                        · {nombreDePoints(section)}
                      </span>
                    </span>
                  </button>
                </h2>
                <div className="fr-collapse" id={collapseId}>
                  <Fiches section={section} />
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
