import Image from "next/image";
import Link from "next/link";
import { categorieDeLaPrestation } from "@/shared/components/NavigationPublique/navigation-publique.config";

import LancezVousSection from "./LancezVousSection";
import MenuPrestations from "./MenuPrestations";
import PartagerPage from "./PartagerPage";
import contentCommon from "../content/common.json";
import { findPhaseByPageUrl, phaseBadgeClassName, phaseDescription, phaseLabel } from "../utils/phase.utils";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || "https://fonds-prevention-argile.beta.gouv.fr";

interface TravauxEligiblesTemplateProps {
  title: string;
  pageLink: string;
  tag: { title: string; className: string; icon?: string } | undefined;
  image: { src: string; alt: string; description: string };
  une_des_solutions: string[];
  solutions: { title: string; details: string[] }[];
  pourquoi_solution_efficace: { subtitle: string; details: string[] };
  quand_mettre_en_oeuvre: {
    prevention: { title: string; details: string[] };
    traitement: { title: string; details: string[] };
    generalite: string;
  };
  a_retenir: string[];
}

export default function TravauxEligiblesTemplate({
  title,
  pageLink,
  tag = { title: "", className: "", icon: "" },
  image,
  une_des_solutions,
  solutions,
  pourquoi_solution_efficace = { subtitle: "", details: [] },
  quand_mettre_en_oeuvre,
  a_retenir,
}: TravauxEligiblesTemplateProps) {
  const categorie = categorieDeLaPrestation(pageLink);

  return (
    <section className="fr-container-fluid">
      <div className="fr-container">
        <div className="fr-grid-row">
          <div className="fr-col-12 fr-col-md-4 fr-col-lg-3">
            <MenuPrestations pageLink={pageLink} />
          </div>
          <div className="fr-col-12 fr-col-md-8 fr-col-lg-9 fr-pb-10w">
            <nav role="navigation" className="fr-breadcrumb" aria-label="vous êtes ici :">
              <button type="button" className="fr-breadcrumb__button" aria-expanded="false" aria-controls="breadcrumb">
                Voir le fil d'ariane
              </button>
              <div className="fr-collapse" id="breadcrumb">
                <ol className="fr-breadcrumb__list">
                  <li>
                    <Link className="fr-breadcrumb__link" id="segment-0" href="/">
                      {contentCommon.fil_ariane.accueil}
                    </Link>
                  </li>
                  <li>
                    <Link className="fr-breadcrumb__link" id="segment-1" href="/#travaux-eligibles">
                      {contentCommon.fil_ariane.prestations}
                    </Link>
                  </li>
                  {categorie && (
                    <li>
                      <span className="fr-breadcrumb__link">{categorie.label}</span>
                    </li>
                  )}
                  <li>
                    <a className="fr-breadcrumb__link" id="segment-2" aria-current="page" href={pageLink}>
                      {title}
                    </a>
                  </li>
                </ol>
              </div>
            </nav>
            <div className="[&_h2]:text-[var(--text-title-grey)]! [&_h2]:mt-4!">
              <h1>{title}</h1>

              {(() => {
                const phase = findPhaseByPageUrl(pageLink);
                return (
                  <>
                    <ul className="fr-badges-group">
                      <li>
                        <p className={`fr-badge ${tag.icon} fr-badge--icon-left`}>{tag.title}</p>
                      </li>
                      {phase && (
                        <li>
                          <p className={`fr-badge ${phaseBadgeClassName(phase)}`}>{phaseLabel(phase)}</p>
                        </li>
                      )}
                    </ul>

                    {phase && (
                      <div className="fr-callout fr-mt-4w">
                        <h3 className="fr-callout__title">Cette prestation fait partie de la phase {phase}</h3>
                        <p className="fr-callout__text">{phaseDescription(phase)}</p>
                      </div>
                    )}
                  </>
                );
              })()}

              {/* Image */}
              <figure role="group" className="fr-content-media" aria-label="Description / Source">
                <div className="fr-content-media__img">
                  <Image
                    className="fr-responsive-img fr-ratio-32x9"
                    src={image.src}
                    alt={image.alt}
                    quality={95}
                    width={564}
                    height={318}
                  />
                </div>
                <figcaption className="fr-content-media__caption">{image.description}</figcaption>
              </figure>

              {/* Une des solutions pour protéger votre maison */}
              <div className="fr-my-6w">
                <h1>{contentCommon.une_des_solutions_title}</h1>
                {une_des_solutions.map((une_solution, index) => (
                  <p key={index}>{une_solution}</p>
                ))}
              </div>

              {/* En quoi consiste cette solution ? */}
              <div className="fr-my-6w">
                <h1>{contentCommon.en_quoi_consiste_solution_title}</h1>
                {solutions.map((solution, index) => (
                  <div key={index}>
                    <h4 key={index}>{solution.title}</h4>
                    <ul>
                      {solution.details.map((detail, detailIndex) => (
                        <li key={detailIndex}>{detail}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              {/* Pourquoi cette solution est efficace */}
              <div className="fr-my-6w">
                <h1>{contentCommon.pourquoi_solution_efficace_title}</h1>
                <p>{pourquoi_solution_efficace.subtitle}</p>
                <ul>
                  {pourquoi_solution_efficace.details.map((detail, index) => (
                    <li key={index}>{detail}</li>
                  ))}
                </ul>
              </div>

              {/* Quand mettre en oeuvre la solution */}
              <div className="fr-my-6w">
                <h1>{contentCommon.quand_mettre_en_oeuvre_title}</h1>

                {quand_mettre_en_oeuvre.generalite && <p>{quand_mettre_en_oeuvre.generalite}</p>}
                <h4>{quand_mettre_en_oeuvre.prevention.title}</h4>
                <ul>
                  {quand_mettre_en_oeuvre.prevention.details.map((detail, index) => (
                    <li key={index}>{detail}</li>
                  ))}
                </ul>
                <h4>{quand_mettre_en_oeuvre.traitement.title}</h4>
                <ul>
                  {quand_mettre_en_oeuvre.traitement.details.map((detail, index) => (
                    <li key={index}>{detail}</li>
                  ))}
                </ul>
              </div>

              {/* A retenir */}
              <div className="fr-callout fr-icon-info-line">
                <h3 className="fr-callout__title">{contentCommon.a_retenir_title}</h3>
                {a_retenir.map((retenir, index) => (
                  <p key={index} className="fr-callout__text">
                    {retenir}
                  </p>
                ))}
              </div>
            </div>

            {/* Section Lancez-vous  */}
            <LancezVousSection />

            {/* Autres travaux */}
            <section>
              <div>
                <h2>{contentCommon.autres_travaux_section.title}</h2>
                <div className="fr-tabs">
                  <ul className="fr-tabs__list" role="tablist" aria-label="">
                    {contentCommon.autres_travaux_section.travaux_tabs.map((tab, index) => (
                      <li key={index} role="presentation">
                        <button
                          type="button"
                          id={`tab-${index}`}
                          className={`fr-tabs__tab ${tab.icon} fr-tabs__tab--icon-left px-3!`}
                          tabIndex={index === 0 ? 0 : -1}
                          role="tab"
                          aria-selected={index === 0 ? "true" : "false"}
                          aria-controls={`tab-${index}-panel`}>
                          {tab.title}
                        </button>
                      </li>
                    ))}
                  </ul>
                  {contentCommon.autres_travaux_section.travaux_tabs.map((tab, index) => (
                    <div
                      id={`tab-${index}-panel`}
                      key={index}
                      className={`fr-tabs__panel ${index === 0 ? "fr-tabs__panel--selected" : ""}`}
                      role="tabpanel"
                      aria-labelledby={`tab-${index}`}
                      tabIndex={0}>
                      <div className="fr-grid-row fr-grid-row--gutters">
                        {tab.travaux.map((item, textIndex) =>
                          item.name === title ? null : (
                            <div key={textIndex} className="fr-col-12 fr-col-lg-6">
                              <div className="fr-card fr-enlarge-link fr-card--horizontal">
                                <div className="fr-card__body">
                                  <div className="fr-card__content">
                                    <h3 className="fr-card__title">
                                      <a href={item.pageUrl}>{item.name}</a>
                                    </h3>
                                    <div className="fr-card__start"></div>
                                  </div>
                                </div>
                                <div className="fr-card__header">
                                  <div className="fr-card__img">
                                    <Image
                                      className="fr-responsive-img"
                                      src={item.image.src}
                                      alt={item.image.alt}
                                      width={300}
                                      height={200}
                                    />
                                  </div>
                                </div>
                              </div>
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <PartagerPage url={`${BASE_URL}${pageLink}`} titre={title} />
          </div>
        </div>
      </div>
    </section>
  );
}
