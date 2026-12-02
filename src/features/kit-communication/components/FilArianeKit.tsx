import Link from "next/link";

import { KIT_COLLECTIVITES_URL } from "../domain/kit-routes";

interface FilArianeKitProps {
  id: string;
  kit: string;
  /** Niveaux entre le kit et la page courante, du plus haut au plus bas. */
  niveaux?: { label: string; href: string }[];
  /** Page courante sous le kit ; absente, le kit est la page courante. */
  page?: string;
}

export function FilArianeKit({ id, kit, niveaux = [], page }: FilArianeKitProps) {
  return (
    <nav role="navigation" className="fr-breadcrumb" aria-label="vous êtes ici :">
      <button className="fr-breadcrumb__button" aria-expanded="false" aria-controls={id}>
        Voir le fil d'Ariane
      </button>
      <div className="fr-collapse" id={id}>
        <ol className="fr-breadcrumb__list">
          <li>
            <Link className="fr-breadcrumb__link" href="/">
              Accueil
            </Link>
          </li>
          <li>
            {page ? (
              <Link className="fr-breadcrumb__link" href={KIT_COLLECTIVITES_URL}>
                {kit}
              </Link>
            ) : (
              <span className="fr-breadcrumb__link" aria-current="page">
                {kit}
              </span>
            )}
          </li>
          {niveaux.map((niveau) => (
            <li key={niveau.href}>
              <Link className="fr-breadcrumb__link" href={niveau.href}>
                {niveau.label}
              </Link>
            </li>
          ))}
          {page && (
            <li>
              <span className="fr-breadcrumb__link" aria-current="page">
                {page}
              </span>
            </li>
          )}
        </ol>
      </div>
    </nav>
  );
}
