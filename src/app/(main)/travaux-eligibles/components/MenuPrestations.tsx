import Link from "next/link";

import { CATEGORIES_PRESTATIONS } from "@/shared/components/NavigationPublique/navigation-publique.config";

import contentCommon from "../content/common.json";

interface MenuPrestationsProps {
  /** Chemin de la page affichée : sa catégorie est dépliée, son lien marqué comme courant. */
  pageLink: string;
}

export default function MenuPrestations({ pageLink }: MenuPrestationsProps) {
  const { menu } = contentCommon;

  return (
    <nav className="fr-sidemenu h-full" role="navigation" aria-label={menu.label}>
      <div className="fr-sidemenu__inner h-full fr-pt-md-4w">
        <button type="button" className="fr-sidemenu__btn" aria-controls="rubrique-prestations" aria-expanded="false">
          {menu.bouton_mobile}
        </button>
        <div className="fr-collapse" id="rubrique-prestations">
          <ul className="fr-sidemenu__list">
            {CATEGORIES_PRESTATIONS.map((categorie) => {
              const active = categorie.liens.some((lien) => lien.href === pageLink);
              const idListe = `rubrique-prestations-${categorie.id}`;
              return (
                <li key={categorie.id} className={`fr-sidemenu__item ${active ? "fr-sidemenu__item--active" : ""}`}>
                  <button
                    type="button"
                    className="fr-sidemenu__btn"
                    aria-expanded={active}
                    aria-controls={idListe}
                    aria-current={active || undefined}>
                    {categorie.label}
                  </button>
                  <div className={`fr-collapse ${active ? "fr-collapse--expanded" : ""}`} id={idListe}>
                    <ul className="fr-sidemenu__list">
                      {categorie.liens.map((lien) => {
                        const courant = lien.href === pageLink;
                        return (
                          <li
                            key={lien.href}
                            className={`fr-sidemenu__item ${courant ? "fr-sidemenu__item--active" : ""}`}>
                            <Link
                              className="fr-sidemenu__link"
                              href={lien.href}
                              aria-current={courant ? "page" : undefined}>
                              {lien.label}
                            </Link>
                          </li>
                        );
                      })}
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
