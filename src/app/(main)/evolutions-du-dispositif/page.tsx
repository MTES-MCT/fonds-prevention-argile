import type { Metadata } from "next";

import Link from "next/link";

import SavoirSiConcerneSection from "@/app/(main)/(home)/components/SavoirSiConcerneSection";

import EvolutionsCles from "./components/EvolutionsCles";
import content from "./content/content.json";

const DESCRIPTION =
  "Les maisons en zone d'aléa moyen deviennent éligibles au Fonds prévention argile, et la phase travaux est mieux financée.";

export const metadata: Metadata = {
  title: "Évolutions du dispositif | Fonds Prévention Argile",
  description: DESCRIPTION,
  openGraph: {
    title: "Évolutions du dispositif | Fonds Prévention Argile",
    description: DESCRIPTION,
    type: "website",
  },
};

export default function EvolutionsDuDispositifPage() {
  return (
    <>
      <section className="fr-py-2v">
        <div className="fr-container">
          <nav role="navigation" className="fr-breadcrumb" aria-label="vous êtes ici :">
            <button className="fr-breadcrumb__button" aria-expanded="false" aria-controls="breadcrumb-evolutions">
              Voir le fil d'Ariane
            </button>
            <div className="fr-collapse" id="breadcrumb-evolutions">
              <ol className="fr-breadcrumb__list">
                <li>
                  <Link className="fr-breadcrumb__link" href="/">
                    {content.breadcrumb.home}
                  </Link>
                </li>
                <li>
                  <span className="fr-breadcrumb__link" aria-current="page">
                    {content.breadcrumb.current}
                  </span>
                </li>
              </ol>
            </div>
          </nav>

          <h1>{content.hero.title}</h1>
          <p className="fr-text--sm fr-mb-4w text-(--text-mention-grey)">{content.hero.source}</p>

          <div className="fr-grid-row">
            <div className="fr-col-12 fr-col-lg-9">
              {content.hero.intro.map((paragraphe, index) => (
                <p key={index} className="fr-text--lead">
                  {paragraphe}
                </p>
              ))}
              <Link className="fr-btn fr-btn--icon-right fr-icon-arrow-right-line fr-mb-6w" href={content.hero.cta_url}>
                {content.hero.cta_label}
              </Link>
            </div>
          </div>

          <EvolutionsCles />

          <div className="fr-callout fr-mt-6w fr-mb-4w">
            <h3 className="fr-callout__title">{content.links.title}</h3>
            <ul className="fr-mt-2w">
              {content.links.items.map((lien) => (
                <li key={lien.url} className="fr-mb-1w">
                  {lien.external ? (
                    <a
                      className="fr-link fr-icon-external-link-line fr-link--icon-right"
                      href={lien.url}
                      target="_blank"
                      rel="noopener noreferrer">
                      {lien.label}
                    </a>
                  ) : (
                    <Link className="fr-link" href={lien.url}>
                      {lien.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="fr-container-fluid fr-py-10w">
        <div className="fr-container">
          <div className="fr-grid-row fr-grid-row--gutters">
            <div className="fr-col-12 fr-col-lg-4">
              <h2>{content.faq_section.title}</h2>
            </div>
            <div className="fr-col-12 fr-col-lg-8">
              <div data-fr-group="true" className="fr-accordions-group">
                {content.faq_section.faqs.map((faq, index) => (
                  <section key={`faq-${index}`} className="fr-accordion">
                    <h3 className="fr-accordion__title">
                      <button
                        type="button"
                        className="fr-accordion__btn"
                        aria-expanded="false"
                        aria-controls={`accordion-evolutions-${index + 1}`}>
                        {faq.question}
                      </button>
                    </h3>
                    <div className="fr-collapse" id={`accordion-evolutions-${index + 1}`}>
                      <div dangerouslySetInnerHTML={{ __html: faq.answer }} />
                    </div>
                  </section>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <SavoirSiConcerneSection />
    </>
  );
}
