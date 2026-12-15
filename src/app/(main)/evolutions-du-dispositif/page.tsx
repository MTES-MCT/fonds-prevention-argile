import type { Metadata } from "next";

import Link from "next/link";

import SavoirSiConcerneSection from "@/app/(main)/(home)/components/SavoirSiConcerneSection";

import EvolutionsCles from "./components/EvolutionsCles";
import content from "./content/content.json";

const DESCRIPTION =
  "Aléa moyen désormais éligible, phase travaux mieux financée, avances et acomptes pour tous : ce qui change au Fonds prévention argile.";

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
      <section className="fr-container-fluid fr-pb-6w bg-(--background-alt-blue-france)">
        <div className="fr-container">
          <nav role="navigation" className="fr-breadcrumb fr-mt-0 fr-pt-3v" aria-label="vous êtes ici :">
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

          <p className="fr-badge fr-badge--new fr-mb-2w">{content.hero.badge}</p>
          <h1>{content.hero.title}</h1>
          <p className="fr-text--lead fr-col-lg-8 fr-px-0">{content.hero.intro}</p>

          <ul className="fr-raw-list fr-grid-row fr-grid-row--gutters fr-mb-4w">
            {content.hero.chiffres.map((item) => (
              <li key={item.ancre} className="fr-col-12 fr-col-md-4">
                <a
                  href={item.ancre}
                  className="flex h-full items-center gap-4 rounded-lg bg-(--background-default-grey) fr-p-3w [background-image:none] no-underline hover:bg-(--background-default-grey-hover)">
                  <span className={`${item.icone} fr-icon--lg text-(--text-title-blue-france)`} aria-hidden="true" />
                  <span>
                    <span className="fr-h5 block fr-mb-0 text-(--text-title-blue-france)">{item.chiffre}</span>
                    <span className="fr-text--sm block fr-mb-0 text-(--text-default-grey)">{item.detail}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>

          <Link className="fr-btn fr-btn--lg fr-btn--icon-right fr-icon-arrow-right-line" href={content.hero.cta_url}>
            {content.hero.cta_label}
          </Link>
        </div>
      </section>

      <div className="fr-container fr-mt-4w">
        <EvolutionsCles />
      </div>

      <section className="fr-container-fluid fr-py-8w">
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
