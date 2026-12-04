import Link from "next/link";

import content from "@/app/(main)/kit-de-communication/territoire/content/content.json";

import { urlOutilKit } from "../domain/kit-routes";
import { CATEGORIES_OUTILS } from "../domain/outils-kit";
import type { TerritoireKit } from "../domain/territoire";

interface MenuOutilsProps {
  /** Outil affiché : sa catégorie est dépliée, son lien marqué comme courant. */
  outil: string;
  territoire: TerritoireKit | null;
}

export function MenuOutils({ outil, territoire }: MenuOutilsProps) {
  const { page_outil: textes } = content;

  return (
    <nav className="fr-sidemenu h-full" role="navigation" aria-labelledby="rubrique-outils-titre">
      <div className="fr-sidemenu__inner h-full fr-pt-md-4w">
        <button type="button" className="fr-sidemenu__btn" aria-controls="rubrique-outils" aria-expanded="false">
          {textes.menu_title}
        </button>
        <div className="fr-collapse" id="rubrique-outils">
          <p className="fr-sidemenu__title" id="rubrique-outils-titre">
            {textes.menu_title}
          </p>
          <ul className="fr-sidemenu__list">
            {CATEGORIES_OUTILS.map((categorie, rang) => {
              const active = categorie.outils.some(({ id }) => id === outil);
              const idListe = `rubrique-outils-${rang}`;
              return (
                <li key={categorie.title} className={`fr-sidemenu__item ${active ? "fr-sidemenu__item--active" : ""}`}>
                  <button
                    type="button"
                    className="fr-sidemenu__btn"
                    aria-expanded={active}
                    aria-controls={idListe}
                    aria-current={active || undefined}>
                    {categorie.title}
                  </button>
                  <div className={`fr-collapse ${active ? "fr-collapse--expanded" : ""}`} id={idListe}>
                    <ul className="fr-sidemenu__list">
                      {categorie.outils.map(({ id, title }) => (
                        <li key={id} className={`fr-sidemenu__item ${id === outil ? "fr-sidemenu__item--active" : ""}`}>
                          <Link
                            className="fr-sidemenu__link"
                            href={urlOutilKit(id, territoire)}
                            aria-current={id === outil ? "page" : undefined}>
                            {title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </nav>
  );
}
