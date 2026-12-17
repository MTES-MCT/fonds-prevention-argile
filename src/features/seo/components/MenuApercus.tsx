import Link from "next/link";

export interface GroupeApercus {
  titre: string;
  chemins: string[];
}

interface MenuApercusProps {
  groupes: GroupeApercus[];
  /** Page affichée, ou null pour la vue d'ensemble. */
  choix: string | null;
  lienVers: (chemin: string | null) => string;
  nomDe: (chemin: string) => string;
  aReprendre: (chemin: string) => boolean;
}

export function MenuApercus({ groupes, choix, lienVers, nomDe, aReprendre }: MenuApercusProps) {
  return (
    <nav aria-labelledby="menu-apercus-titre" className="fr-sidemenu fr-sidemenu--sticky-full-height" role="navigation">
      <div className="fr-sidemenu__inner">
        <button aria-controls="menu-apercus" aria-expanded="false" className="fr-sidemenu__btn" type="button">
          Pages du site
        </button>
        <div className="fr-collapse" id="menu-apercus">
          <p className="fr-sidemenu__title" id="menu-apercus-titre">
            Pages du site
          </p>
          <ul className="fr-sidemenu__list">
            <li className={`fr-sidemenu__item ${choix ? "" : "fr-sidemenu__item--active"}`}>
              <Link
                aria-current={choix ? undefined : "page"}
                className="fr-sidemenu__link"
                href={lienVers(null)}
                scroll={false}>
                Toutes les pages
              </Link>
            </li>
            {groupes.map((groupe, rang) => {
              const active = choix !== null && groupe.chemins.includes(choix);
              const defauts = groupe.chemins.filter(aReprendre).length;
              const idListe = `menu-apercus-${rang}`;
              return (
                <li className={`fr-sidemenu__item ${active ? "fr-sidemenu__item--active" : ""}`} key={groupe.titre}>
                  <button
                    aria-controls={idListe}
                    aria-current={active || undefined}
                    aria-expanded={active}
                    className="fr-sidemenu__btn"
                    type="button">
                    {groupe.titre}
                    {defauts > 0 ? ` (${defauts} à reprendre)` : ""}
                  </button>
                  <div className={`fr-collapse ${active ? "fr-collapse--expanded" : ""}`} id={idListe}>
                    <ul className="fr-sidemenu__list">
                      {groupe.chemins.map((chemin) => (
                        <li
                          className={`fr-sidemenu__item ${chemin === choix ? "fr-sidemenu__item--active" : ""}`}
                          key={chemin}>
                          <Link
                            aria-current={chemin === choix ? "page" : undefined}
                            className="fr-sidemenu__link"
                            href={lienVers(chemin)}
                            scroll={false}>
                            {nomDe(chemin)}
                            {aReprendre(chemin) ? " (à reprendre)" : ""}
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
