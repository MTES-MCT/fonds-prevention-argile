import { useId } from "react";
import {
  SOURCES_VULNERABILITE_TITRE,
  SOURCES_VULNERABILITE_INTRO,
  SOURCES_VULNERABILITE_CHAPO,
  SOURCES_VULNERABILITE_ITEMS,
} from "../../domain/value-objects/resultat-content.const";

/**
 * Pédagogie RGA, repliée en fin de résultat : utile une fois le résultat lu, pas avant lui.
 * Texte partagé avec le PDF téléchargeable (`resultat-content.const.ts`).
 */
export function ComprendreSourcesVulnerabilite() {
  const collapseId = useId();

  return (
    <div className="fr-accordions-group fr-my-4w">
      <section className="fr-accordion">
        <h2 className="fr-accordion__title">
          <button type="button" className="fr-accordion__btn" aria-expanded="false" aria-controls={collapseId}>
            {SOURCES_VULNERABILITE_TITRE}
          </button>
        </h2>
        <div className="fr-collapse" id={collapseId}>
          <p className="fr-mb-3w">{SOURCES_VULNERABILITE_INTRO}</p>
          <p className="fr-mb-2w fr-text--bold">{SOURCES_VULNERABILITE_CHAPO}</p>
          <ul className="fr-mb-0">
            {SOURCES_VULNERABILITE_ITEMS.map((item) => (
              <li key={item.label}>
                <strong>{item.label}</strong> : {item.texte}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
