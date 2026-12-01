import type { Metadata } from "next";

import Image from "next/image";
import Link from "next/link";

import { SelecteurTerritoire } from "@/features/kit-communication/components/SelecteurTerritoire";
import { KIT_ACCES_URL } from "@/features/kit-communication/domain/kit-routes";

import content from "./content/content.json";

export const metadata: Metadata = {
  title: content.meta.title,
  description: content.meta.description,
  openGraph: {
    title: content.meta.title,
    description: content.meta.description,
    type: "website",
  },
};

const ENCADRE = "h-full fr-p-3w bg-(--background-default-grey) border border-(--border-default-grey)";

function LienAccesKit() {
  return (
    <Link className="fr-btn fr-icon-arrow-right-line fr-btn--icon-right" href={KIT_ACCES_URL}>
      {content.acces.label}
    </Link>
  );
}

function FilAriane() {
  return (
    <nav role="navigation" className="fr-breadcrumb" aria-label="vous êtes ici :">
      <button className="fr-breadcrumb__button" aria-expanded="false" aria-controls="breadcrumb-kit">
        Voir le fil d'Ariane
      </button>
      <div className="fr-collapse" id="breadcrumb-kit">
        <ol className="fr-breadcrumb__list">
          <li>
            <Link className="fr-breadcrumb__link" href="/">
              Accueil
            </Link>
          </li>
          <li>
            <span className="fr-breadcrumb__link" aria-current="page">
              {content.fil_ariane}
            </span>
          </li>
        </ol>
      </div>
    </nav>
  );
}

export default function KitDeCommunicationPage() {
  const { hero, selecteur, contenu_kit, retour_experience, pourquoi, webinaire, faq, acces_final } = content;

  return (
    <>
      <div className="fr-container">
        <FilAriane />
      </div>

      <section className="fr-container fr-pb-8w">
        <div className="fr-grid-row fr-grid-row--gutters items-center">
          <div className="fr-col-12 fr-col-lg-6">
            <h1>{hero.title}</h1>
            <p className="fr-text--lg">{hero.text}</p>
            <SelecteurTerritoire id="territoire-hero" label={hero.territoire_label} textes={selecteur} misEnAvant />
          </div>
          <div className="fr-col-12 fr-col-lg-5 fr-col-offset-lg-1">
            <Image
              alt={hero.image.alt}
              className="w-full h-auto"
              height={hero.image.height}
              priority
              sizes="(max-width: 992px) 100vw, 480px"
              src={hero.image.src}
              width={hero.image.width}
            />
          </div>
        </div>
      </section>

      <section className="fr-container-fluid fr-py-8w bg-(--background-alt-grey)">
        <div className="fr-container">
          <h2 className="fr-h3">{contenu_kit.title}</h2>
          <ul className="fr-grid-row fr-grid-row--gutters fr-raw-list fr-mb-3w">
            {contenu_kit.items.map((item) => (
              <li key={item.title} className="fr-col-12 fr-col-md-6 fr-col-lg-3">
                <div className={`${ENCADRE} text-center border-b-4 border-b-(--border-plain-grey)`}>
                  <Image alt="" className="inline-block" height={80} src={item.picto} width={80} />
                  <h3 className="fr-h6 fr-mt-1w fr-mb-1w">{item.title}</h3>
                  <p className="fr-text--sm fr-mb-0">{item.text}</p>
                </div>
              </li>
            ))}
          </ul>
          <LienAccesKit />
        </div>
      </section>

      <section className="fr-container fr-py-8w">
        <h2 className="fr-h3">{retour_experience.title}</h2>
        <div className="fr-grid-row">
          <div className="fr-col-12 fr-col-lg-9">
            <div
              className={`fr-card fr-card--horizontal fr-card--horizontal-tier ${retour_experience.url ? "fr-enlarge-link" : ""}`}>
              <div className="fr-card__body">
                <div className="fr-card__content">
                  <h3 className="fr-card__title">
                    {retour_experience.url ? (
                      <a href={retour_experience.url} target="_blank" rel="noopener noreferrer">
                        {retour_experience.card_title}
                      </a>
                    ) : (
                      retour_experience.card_title
                    )}
                  </h3>
                  <p className="fr-card__desc">{retour_experience.card_text}</p>
                  <div className="fr-card__start">
                    <ul className="fr-badges-group">
                      <li>
                        <p className="fr-badge fr-badge--sm fr-badge--pink-tuile">{retour_experience.tag}</p>
                      </li>
                    </ul>
                  </div>
                  {retour_experience.url && (
                    <div className="fr-card__end">
                      <p className="fr-card__detail">{retour_experience.cta_label}</p>
                    </div>
                  )}
                </div>
              </div>
              <div className="fr-card__header">
                <div className="fr-card__img">
                  <Image
                    alt={retour_experience.image.alt}
                    className="fr-responsive-img"
                    height={retour_experience.image.height}
                    src={retour_experience.image.src}
                    width={retour_experience.image.width}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="fr-container-fluid fr-py-8w bg-(--background-alt-grey)">
        <div className="fr-container">
          <h2 className="fr-h3">{pourquoi.title}</h2>
          <div className="fr-grid-row">
            <p className="fr-col-12 fr-col-lg-8">{pourquoi.text}</p>
          </div>

          <ul className="fr-grid-row fr-grid-row--gutters fr-raw-list">
            {pourquoi.chiffres.map((chiffre) => (
              <li key={chiffre.valeur} className="fr-col-12 fr-col-md-4">
                <div className={ENCADRE}>
                  <span
                    className={`${chiffre.icon} fr-icon--sm text-(--text-action-high-blue-france)`}
                    aria-hidden="true"
                  />
                  <p className="fr-h5 fr-mt-1w fr-mb-1v">{chiffre.valeur}</p>
                  <p className="fr-text--sm fr-mb-0 text-(--text-mention-grey)">{chiffre.detail}</p>
                </div>
              </li>
            ))}
          </ul>

          <div className="fr-grid-row fr-mt-4w">
            <div className="fr-col-12 fr-col-lg-8">
              <div className="fr-callout fr-icon-information-line fr-mb-0">
                <h3 className="fr-callout__title">{pourquoi.mise_en_garde.title}</h3>
                <p className="fr-callout__text">{pourquoi.mise_en_garde.text}</p>
              </div>
            </div>
          </div>

          <div className="fr-grid-row fr-mt-4w bg-(--background-default-grey)">
            <div className="fr-col-12 fr-col-md-5 relative min-h-[240px]">
              <Image
                alt={pourquoi.inaction.image.alt}
                className="object-cover"
                fill
                sizes="(max-width: 768px) 100vw, 480px"
                src={pourquoi.inaction.image.src}
              />
            </div>
            <div className="fr-col-12 fr-col-md-7 fr-p-4w flex flex-col justify-center items-start">
              <h3 className="fr-h3">{pourquoi.inaction.title}</h3>
              <p>{pourquoi.inaction.text}</p>
              <LienAccesKit />
            </div>
          </div>
        </div>
      </section>

      <section className="fr-container fr-py-8w">
        <h2 className="fr-h3">{webinaire.title}</h2>
        <div className="fr-grid-row">
          <div className="fr-col-12 fr-col-lg-8">
            <div className={`${ENCADRE} fr-p-4w`}>
              <h3 className="fr-h4">{webinaire.card_title}</h3>
              <p className={webinaire.url ? "" : "fr-mb-0"}>{webinaire.card_text}</p>
              {webinaire.url && (
                <a className="fr-btn fr-btn--secondary" href={webinaire.url} target="_blank" rel="noopener noreferrer">
                  {webinaire.cta_label}
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="fr-container fr-pb-8w">
        <div className="fr-grid-row fr-grid-row--gutters">
          <div className="fr-col-12 fr-col-lg-4">
            <h2 className="fr-h3">{faq.title}</h2>
            <p className="fr-text--sm">
              {faq.contact_text}
              <br />
              {faq.contact_label} <a href={`mailto:${faq.contact_email}`}>{faq.contact_email}</a>
            </p>
          </div>
          <div className="fr-col-12 fr-col-lg-8">
            <div data-fr-group="true" className="fr-accordions-group">
              {faq.questions.map((item, index) => (
                <section key={item.question} className="fr-accordion">
                  <h3 className="fr-accordion__title">
                    <button
                      type="button"
                      className="fr-accordion__btn"
                      aria-expanded="false"
                      aria-controls={`faq-collectivites-${index}`}>
                      {item.question}
                    </button>
                  </h3>
                  <div className="fr-collapse" id={`faq-collectivites-${index}`}>
                    <p>{item.answer}</p>
                  </div>
                </section>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="fr-container-fluid fr-py-10w bg-(--background-alt-blue-france)">
        <div className="fr-container">
          <div className="fr-grid-row fr-grid-row--center">
            <div className="fr-col-12 fr-col-md-8 fr-col-lg-6">
              <h2>{acces_final.title}</h2>
              <SelecteurTerritoire id="territoire-final" label={acces_final.territoire_label} textes={selecteur} />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
