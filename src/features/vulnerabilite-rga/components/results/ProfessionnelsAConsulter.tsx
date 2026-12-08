import {
  PROFESSIONNELS_TITRE,
  PROFESSIONNELS_INTRO,
  PROFESSIONNELS_ITEMS,
  type ProfessionnelId,
} from "../../domain/value-objects/resultat-content.const";

// Pictogrammes DSFR copiés depuis `@gouvfr/dsfr/dist/artwork/pictograms`, faute d'un pictogramme « eau ».
const PICTOGRAMMES: Record<ProfessionnelId, string> = {
  expert: "/illustrations/professionnels/document-search.svg",
  geotechnique: "/illustrations/professionnels/mountain.svg",
  structures: "/illustrations/professionnels/house.svg",
  hydrologue: "/illustrations/professionnels/map.svg",
  paysagiste: "/illustrations/professionnels/tree.svg",
  architecte: "/illustrations/professionnels/contract.svg",
};

// Rendu dans le callout « Comment réduire cette vulnérabilité ? ». Texte partagé avec le PDF (`resultat-content.const.ts`).
export function ProfessionnelsAConsulter() {
  return (
    <div className="fr-mt-4w">
      <h3 className="fr-h6 fr-mb-1w">{PROFESSIONNELS_TITRE}</h3>
      <p className="fr-text--md fr-mb-2w">{PROFESSIONNELS_INTRO}</p>
      <ul className="fr-raw-list fr-grid-row fr-grid-row--gutters">
        {PROFESSIONNELS_ITEMS.map((item) => (
          <li key={item.id} className="fr-col-12 fr-col-md-6">
            <div className="fr-tile fr-tile--sm fr-tile--horizontal fr-tile--no-icon h-full">
              <div className="fr-tile__body">
                <div className="fr-tile__content">
                  <h4 className="fr-tile__title">{item.label}</h4>
                  <p className="fr-tile__desc">{item.description}</p>
                </div>
              </div>
              <div className="fr-tile__header">
                <div className="fr-tile__pictogram">
                  <svg aria-hidden="true" className="fr-artwork" viewBox="0 0 80 80" width="80px" height="80px">
                    <use className="fr-artwork-decorative" href={`${PICTOGRAMMES[item.id]}#artwork-decorative`} />
                    <use className="fr-artwork-minor" href={`${PICTOGRAMMES[item.id]}#artwork-minor`} />
                    <use className="fr-artwork-major" href={`${PICTOGRAMMES[item.id]}#artwork-major`} />
                  </svg>
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
