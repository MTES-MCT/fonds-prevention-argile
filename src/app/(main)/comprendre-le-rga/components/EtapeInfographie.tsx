import Image from "next/image";
import type { ReactNode } from "react";

import { richTextParser } from "@/shared/utils";

interface Repere {
  numero: number;
  /** Position sur l'image, en pourcentage de sa largeur et de sa hauteur. */
  x: number;
  y: number;
}

interface Legende {
  titre?: string;
  items: { numero: number; text: string }[];
}

interface Props {
  numero: number;
  titre: string;
  chapeau: string;
  paragraphes: string[];
  image: { src: string; alt: string; width: number; height: number };
  reperes: Repere[];
  /** Légendes sous l'image, colonne de gauche puis colonne de droite. */
  legendes: Legende[];
  /** Barre verticale qui partage l'image en deux. */
  separateur?: boolean;
  /** Rendu sous les légendes, dans la colonne de texte. */
  children?: ReactNode;
}

const COLONNE_TEXTE = "fr-col-12 fr-col-lg-8 fr-col-offset-lg-2";
const PASTILLE = "flex shrink-0 items-center justify-center rounded-full font-bold leading-none";
const PASTILLE_REPERE = `${PASTILLE} bg-(--background-flat-info) text-(--text-inverted-info)`;

export default function EtapeInfographie({
  numero,
  titre,
  chapeau,
  paragraphes,
  image,
  reperes,
  legendes,
  separateur = false,
  children,
}: Props) {
  return (
    <section>
      <div className="fr-container-fluid fr-py-5w bg-(--background-contrast-blue-france)">
        <div className="fr-container">
          <div className="fr-grid-row">
            <div className={`${COLONNE_TEXTE} flex items-start gap-3`}>
              <span
                className={`${PASTILLE} w-8 h-8 mt-1 md:mt-2 text-lg bg-(--background-action-high-blue-france) text-(--text-inverted-blue-france)`}
                aria-hidden="true">
                {numero}
              </span>
              <div>
                <h2 className="fr-h1 fr-mb-1v uppercase italic">
                  <span className="fr-sr-only">{numero}. </span>
                  {titre}
                </h2>
                <p className="fr-text--lead fr-text--bold fr-mb-0">{chapeau}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="fr-container fr-pt-6w fr-pb-8w">
        {paragraphes.length > 0 && (
          <div className="fr-grid-row fr-mb-4w">
            <div className={COLONNE_TEXTE}>
              {paragraphes.map((paragraphe, index) => (
                <p key={paragraphe} className={`fr-text--lead ${index === paragraphes.length - 1 ? "fr-mb-0" : ""}`}>
                  {richTextParser(paragraphe)}
                </p>
              ))}
            </div>
          </div>
        )}

        <figure className="m-0">
          <div className="relative overflow-hidden rounded-2xl md:rounded-3xl border border-solid border-(--border-plain-grey)">
            <Image
              alt={image.alt}
              className="block w-full h-auto"
              height={image.height}
              quality={85}
              sizes="(max-width: 1248px) 100vw, 1200px"
              src={image.src}
              width={image.width}
            />
            {separateur && (
              <span
                className="absolute inset-y-0 left-1/2 w-1 md:w-2 -translate-x-1/2 bg-(--border-plain-info)"
                aria-hidden="true"
              />
            )}
            {reperes.map((repere) => (
              <span
                key={repere.numero}
                className={`${PASTILLE_REPERE} absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 text-sm md:w-12 md:h-12 md:text-2xl`}
                style={{ left: `${repere.x}%`, top: `${repere.y}%` }}
                aria-hidden="true">
                {repere.numero}
              </span>
            ))}
          </div>

          <figcaption className="fr-grid-row fr-grid-row--gutters fr-mt-1w">
            {legendes.map((legende) => (
              <div key={legende.items[0].numero} className="fr-col-12 fr-col-md-6">
                {legende.titre && <p className="fr-text--lg fr-text--bold fr-mb-2w">{legende.titre}</p>}
                <ul className="fr-raw-list">
                  {legende.items.map((item) => (
                    <li
                      key={item.numero}
                      className="flex items-start gap-2 fr-mb-2w fr-text--lg fr-text--bold text-(--text-default-info)">
                      <span className={`${PASTILLE_REPERE} w-5 h-5 mt-1 text-xs`}>{item.numero}</span>
                      <span>{item.text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </figcaption>
        </figure>

        {children && (
          <div className="fr-grid-row fr-mt-4w">
            <div className={COLONNE_TEXTE}>{children}</div>
          </div>
        )}
      </div>
    </section>
  );
}
