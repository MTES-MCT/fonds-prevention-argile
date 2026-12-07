import type { Metadata } from "next";

import Link from "next/link";
import { notFound } from "next/navigation";

import { isVulnerabiliteRgaActive } from "@/features/vulnerabilite-rga/domain/value-objects/vulnerabilite-disponibilite";
import { VULNERABILITE_RGA_URL } from "@/features/vulnerabilite-rga/domain/value-objects/vulnerabilite-routes";

import EtapeInfographie from "./components/EtapeInfographie";
import content from "./content/content.json";

const DESCRIPTION =
  "Le sol, la maison, son environnement proche : comprendre en 3 temps pourquoi une maison est vulnérable au retrait-gonflement des argiles, et comment la protéger.";

export const metadata: Metadata = {
  title: "Ma maison est-elle vulnérable au RGA ? | Fonds Prévention Argile",
  description: DESCRIPTION,
  openGraph: {
    title: "Ma maison est-elle vulnérable au RGA ? | Fonds Prévention Argile",
    description: DESCRIPTION,
    type: "website",
  },
};

const COLONNE_TEXTE = "fr-col-12 fr-col-lg-8 fr-col-offset-lg-2";

export default function ComprendreLeRgaPage() {
  // Toute la page mène au simulateur de vulnérabilité, hors production (ADR-0030).
  if (!isVulnerabiliteRgaActive()) notFound();

  const { hero, cta, sol, maison, environnement, agir, en_savoir_plus, credits } = content;

  return (
    <>
      {/* Crème du papier des illustrations, absent des jetons DSFR : elles se fondent ainsi dans la page. */}
      <div className="bg-[#fcfbf2]">
        <section className="fr-container fr-py-8w">
          <div className="fr-grid-row">
            <div className={COLONNE_TEXTE}>
              <h1 className="fr-mb-1w">
                {hero.title[0]} <br className="hidden md:inline" />
                {hero.title[1]}
              </h1>
              <p className="fr-text--lead font-medium fr-mb-4w">
                {hero.subtitle.avant}{" "}
                <span className="px-1 whitespace-nowrap bg-(--background-action-high-blue-france) text-(--text-inverted-blue-france)">
                  {hero.subtitle.accent}
                </span>{" "}
                {hero.subtitle.apres}
              </p>
              <div className="fr-alert fr-alert--info fr-alert--sm w-fit bg-(--background-default-grey)">
                <p>
                  {hero.encart.question}
                  <br />
                  {hero.encart.text}{" "}
                  <Link href={VULNERABILITE_RGA_URL} target="_blank" rel="noopener noreferrer">
                    {hero.encart.lien}
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </section>

        <EtapeInfographie
          numero={1}
          titre={sol.title}
          chapeau={sol.lead}
          paragraphes={sol.paragraphs}
          image={sol.image}
          reperes={sol.reperes}
          legendes={sol.legendes}
          separateur
        />

        <EtapeInfographie
          numero={2}
          titre={maison.title}
          chapeau={maison.lead}
          paragraphes={maison.paragraphs}
          image={maison.image}
          reperes={maison.reperes}
          legendes={maison.legendes}
        />

        <EtapeInfographie
          numero={3}
          titre={environnement.title}
          chapeau={environnement.lead}
          paragraphes={environnement.paragraphs}
          image={environnement.image}
          reperes={environnement.reperes}
          legendes={environnement.legendes}
          separateur>
          <div className="fr-callout fr-icon-focus-3-line fr-mb-0">
            <p className="fr-callout__text fr-text--bold">{environnement.objectif}</p>
          </div>
        </EtapeInfographie>
      </div>

      <section className="fr-container-fluid fr-py-10w bg-(--background-alt-blue-france)">
        <div className="fr-container">
          <div className="fr-grid-row">
            <div className={COLONNE_TEXTE}>
              <h2 className="fr-h4">{agir.title}</h2>
              <p className="fr-text--lg">{agir.text}</p>
              <Link className="fr-btn fr-icon-arrow-right-line fr-btn--icon-right" href={VULNERABILITE_RGA_URL}>
                {cta.label}
              </Link>
              <p className="fr-text--sm fr-mt-1w fr-mb-0">{cta.mention}</p>
              <p className="fr-mt-6w fr-mb-0">
                {en_savoir_plus.text}{" "}
                <a
                  className="fr-link fr-icon-external-link-line fr-link--icon-right"
                  href={en_savoir_plus.url}
                  target="_blank"
                  rel="noopener noreferrer">
                  {en_savoir_plus.label}
                </a>
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="fr-container fr-py-4w">
        <div className="fr-grid-row">
          <div className={COLONNE_TEXTE}>
            <p className="fr-text--xs fr-mb-1w text-(--text-mention-grey)">{credits.avertissement}</p>
            <p className="fr-text--xs fr-mb-0 text-(--text-mention-grey)">{credits.mention}</p>
          </div>
        </div>
      </section>
    </>
  );
}
