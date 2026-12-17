import type { Metadata } from "next";

import Image from "next/image";
import Link from "next/link";

import { FilArianeKit } from "@/features/kit-communication/components/FilArianeKit";
import { SelecteurTerritoire } from "@/features/kit-communication/components/SelecteurTerritoire";
import {
  KIT_COLLECTIVITES_URL,
  KIT_RETOUR_EXPERIENCE_PUY_DE_DOME_URL,
  KIT_TERRITOIRE_URL,
  KIT_WEBINAIRE_URL,
} from "@/features/kit-communication/domain/kit-routes";

import content from "./content/content.json";
import { construireMetadata } from "@/shared/seo/metadata";
import { IMAGE_PARTAGE_KIT } from "@/features/kit-communication/domain/image-partage-kit";

export const metadata: Metadata = construireMetadata({
  titre: content.meta.title,
  description: content.meta.description,
  chemin: KIT_COLLECTIVITES_URL,
  image: IMAGE_PARTAGE_KIT,
});

const ENCADRE = "h-full bg-(--background-default-grey) border border-(--border-default-grey)";
const BLOC_IMAGE_TEXTE = "flex flex-wrap bg-(--background-default-grey) border border-(--border-default-grey)";
const BLOC_IMAGE = "relative flex-[1_1_20rem] min-h-64";
const BLOC_TEXTE = "flex-[1_1_24rem] px-6 py-8 md:p-12 flex flex-col justify-center items-start";

function LienAccesKit({ className = "" }: { className?: string }) {
  return (
    <Link className={`fr-btn fr-icon-arrow-right-line fr-btn--icon-right ${className}`} href={KIT_TERRITOIRE_URL}>
      {content.acces.label}
    </Link>
  );
}

export default function KitDeCommunicationPage() {
  const { hero, selecteur, contenu_kit, retour_experience, pourquoi, webinaire, faq, acces_final } = content;

  return (
    <>
      <div className="fr-container">
        <FilArianeKit id="fil-ariane-kit" kit={content.fil_ariane} />
      </div>

      <section className="pt-12 pb-16">
        <div className="fr-container">
          <div className="fr-grid-row fr-grid-row--gutters fr-grid-row--middle">
            <div className="fr-col-12 fr-col-lg-7">
              <h1>{hero.title}</h1>
              <p className="fr-text--lead">{hero.text}</p>
              <SelecteurTerritoire id="territoire-hero" label={hero.territoire_label} textes={selecteur} />
            </div>
            <div className="fr-col-12 fr-col-lg-5">
              <Image
                alt={hero.image.alt}
                className="block w-full max-w-[30rem] h-auto mx-auto rounded-3xl"
                height={hero.image.height}
                priority
                sizes="(max-width: 992px) 100vw, 480px"
                src={hero.image.src}
                width={hero.image.width}
              />
            </div>
          </div>
        </div>
      </section>

      <section className="fr-py-8w bg-(--background-alt-grey)">
        <div className="fr-container">
          <h2 className="fr-mb-4w">{contenu_kit.title}</h2>
          <ul className="fr-grid-row fr-grid-row--gutters fr-raw-list">
            {contenu_kit.items.map((item) => (
              <li key={item.title} className="fr-col-12 fr-col-sm-6 fr-col-lg-3">
                <div className={`${ENCADRE} px-6 py-8 text-center border-b-4 border-b-(--border-plain-grey)`}>
                  <Image alt="" className="inline-block" height={72} src={item.picto} width={72} />
                  <h3 className="fr-h6 fr-mt-2w fr-mb-1w">{item.title}</h3>
                  <p className="fr-mb-0">{item.text}</p>
                </div>
              </li>
            ))}
          </ul>
          <LienAccesKit className="fr-mt-3w" />
        </div>
      </section>

      <section className="fr-py-8w">
        <div className="fr-container">
          <h2 className="fr-mb-4w">{retour_experience.title}</h2>
          <div className="fr-grid-row">
            <div className="fr-col-12 fr-col-lg-8">
              <div className="fr-card fr-enlarge-link fr-card--horizontal fr-card--horizontal-tier">
                <div className="fr-card__body">
                  <div className="fr-card__content">
                    <h3 className="fr-card__title">
                      <Link href={KIT_RETOUR_EXPERIENCE_PUY_DE_DOME_URL}>{retour_experience.card_title}</Link>
                    </h3>
                    <p className="fr-card__desc">{retour_experience.card_text}</p>
                    <div className="fr-card__start">
                      <ul className="fr-badges-group">
                        <li>
                          <p className="fr-badge fr-badge--purple-glycine">{retour_experience.tag}</p>
                        </li>
                      </ul>
                    </div>
                    <div className="fr-card__end">
                      <p className="fr-card__detail">{retour_experience.cta_label}</p>
                    </div>
                  </div>
                </div>
                <div className="fr-card__header">
                  <div className="fr-card__img">
                    <Image
                      alt={retour_experience.image.alt}
                      className="fr-responsive-img object-top!"
                      height={retour_experience.image.height}
                      src={retour_experience.image.src}
                      width={retour_experience.image.width}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="fr-py-8w bg-(--background-alt-grey)">
        <div className="fr-container">
          <h2>{pourquoi.title}</h2>
          <div className="fr-grid-row">
            <div className="fr-col-12 fr-col-lg-8">
              <p className="fr-text--lead">{pourquoi.text}</p>
            </div>
          </div>

          <ul className="fr-grid-row fr-grid-row--gutters fr-raw-list fr-mb-4w">
            {pourquoi.chiffres.map((chiffre) => (
              <li key={chiffre.valeur} className="fr-col-12 fr-col-md-4">
                <div className={`${ENCADRE} fr-p-3w`}>
                  <span
                    className={`${chiffre.icon} fr-icon--sm block fr-mb-2w ${
                      chiffre.alerte ? "text-(--text-default-error)" : "text-(--text-title-blue-france)"
                    }`}
                    aria-hidden="true"
                  />
                  <p className="fr-h4 fr-mb-1w">{chiffre.valeur}</p>
                  <p className="fr-text--sm fr-mb-0">{chiffre.detail}</p>
                </div>
              </li>
            ))}
          </ul>

          <div className="fr-grid-row">
            <div className="fr-col-12 fr-col-lg-8">
              <div className="fr-callout fr-icon-info-line fr-mb-4w">
                <h3 className="fr-callout__title">{pourquoi.mise_en_garde.title}</h3>
                <p className="fr-callout__text">{pourquoi.mise_en_garde.text}</p>
              </div>
            </div>
          </div>

          <div className={BLOC_IMAGE_TEXTE}>
            <div className={BLOC_IMAGE}>
              <Image
                alt={pourquoi.inaction.image.alt}
                className="object-cover"
                fill
                sizes="(max-width: 768px) 100vw, 560px"
                src={pourquoi.inaction.image.src}
              />
            </div>
            <div className={BLOC_TEXTE}>
              <p className="fr-h3">{pourquoi.inaction.title}</p>
              <p className="fr-text--lg">{pourquoi.inaction.text}</p>
              <LienAccesKit />
            </div>
          </div>
          <p className="fr-text--xs fr-mt-2w fr-mb-0 text-(--text-mention-grey)">{pourquoi.sources}</p>
        </div>
      </section>

      <section className="fr-py-8w">
        <div className="fr-container">
          <h2 className="fr-mb-4w">{webinaire.title}</h2>
          <div className={`${BLOC_IMAGE_TEXTE} fr-mb-8w`}>
            <div className={BLOC_TEXTE}>
              <h3 className="fr-h4">{webinaire.card_title}</h3>
              <p>{webinaire.card_text}</p>
              <a
                className="fr-btn fr-btn--secondary fr-icon-external-link-line fr-btn--icon-right"
                href={KIT_WEBINAIRE_URL}
                target="_blank"
                rel="noopener noreferrer"
                title={`${webinaire.cta_label} – nouvelle fenêtre`}>
                {webinaire.cta_label}
              </a>
            </div>
            <div className={BLOC_IMAGE}>
              <Image
                alt={webinaire.image.alt}
                className="object-cover"
                fill
                sizes="(max-width: 768px) 100vw, 560px"
                src={webinaire.image.src}
              />
            </div>
          </div>

          <div className="fr-grid-row fr-grid-row--gutters">
            <div className="fr-col-12 fr-col-lg-4">
              <h2 className="fr-h3 fr-mb-1w">{faq.title}</h2>
              <p>
                {faq.contact_text}
                <br />
                {faq.contact_label} <a href={`mailto:${faq.contact_email}`}>{faq.contact_email}</a>
              </p>
            </div>
            <div className="fr-col-12 fr-col-lg-8">
              <div className="fr-accordions-group">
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
                      <p className="fr-mb-0">{item.answer}</p>
                    </div>
                  </section>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="fr-py-8w bg-(--background-alt-blue-france)">
        <div className="fr-container">
          <div className="fr-grid-row fr-grid-row--center">
            <div className="fr-col-12 fr-col-md-10 fr-col-lg-7">
              <h2 className="fr-h1">{acces_final.title}</h2>
              <SelecteurTerritoire id="territoire-final" label={acces_final.territoire_label} textes={selecteur} />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
